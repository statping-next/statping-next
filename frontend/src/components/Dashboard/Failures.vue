<template>
    <div v-if="service" class="col-12">
        <h3>{{service.name}} {{ $t('failures') }}
            <button v-if="failures.length>0" @click="deleteFailures" class="btn btn-danger float-right">{{ $t('delete_all') }}</button>
        </h3>

        <div class="card mt-4 mb-4">
            <div class="card-header">
                {{ $t('search_and_filter') }}
                <span class="float-right">
                    <font-awesome-icon v-if="loading" icon="circle-notch" spin/>
                </span>
            </div>
            <div class="card-body">
                <form @submit.prevent="performSearch">
                    <div class="form-row">
                        <div class="col">
                            <label for="fromdate">{{ $t('from_date') }}</label>
                            <flatPickr id="fromdate" :disabled="loading" v-model="start_time" :config="{ wrap: true, allowInput: true, enableTime: true, dateFormat: 'Z', altInput: true, altFormat: 'Y-m-d h:i K', maxDate: new Date() }" type="text" class="form-control text-left d-block" required />
                        </div>
                        <div class="col">
                            <label for="todate">{{ $t('to_date') }}</label>
                            <flatPickr id="todate" :disabled="loading" v-model="end_time" :config="{ wrap: true, allowInput: true, enableTime: true, dateFormat: 'Z', altInput: true, altFormat: 'Y-m-d h:i K', maxDate: new Date() }" type="text" class="form-control text-left d-block" required />
                        </div>
                        <div class="col">
                            <label for="search">{{ $t('search_terms') }}</label>
                            <div class="d-flex">
                                <input id="search" type="text" v-model="search" class="form-control" @keyup.enter="performSearch">
                                <button type="submit" class="btn btn-primary ml-2" :disabled="loading">
                                    {{ $t('search_btn') }}
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="form-row mt-3">
                        <div class="col">
                            <span @click="show_checkins = !!show_checkins" class="switch float-left">
                                <input v-model="show_checkins" type="checkbox" class="switch" id="showcheckins" v-bind:checked="show_checkins">
                                 <label v-if="show_checkins" for="showcheckins">{{ $t('showing_checkin_failures') }}</label>
                                 <label v-else for="showcheckins">{{ $t('view_checkin_failures') }}</label>
                            </span>
                        </div>
                    </div>
                </form>
            </div>
        </div>

        <div v-if="failures.length === 0" class="alert alert-info">
            <span v-if="search">
                Could not find any failures with issue: "{{search}}"
            </span>
            <span v-else>
                You don't have any failures for {{service.name}}. Way to go!
            </span>
        </div>

        <table v-else class="table">
            <thead>
            <tr>
                <th scope="col">#</th>
                <th scope="col">{{ $t('failure_issue') }}</th>
                <th scope="col">{{ $t('failure_status_code') }}</th>
                <th scope="col">{{ $t('failure_ping') }}</th>
                <th scope="col">{{ $t('created') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="(failure, index) in failures" :key="index">
                <th class="font-1" scope="row">{{failure.id}}</th>
                <td class="font-1">{{failure.issue}}</td>
                <td class="font-1">{{failure.error_code}}</td>
                <td class="font-1">{{humanTime(failure.ping)}}</td>
                <td class="font-1">{{ago(failure.created_at)}}</td>
            </tr>

            </tbody>
        </table>

        <nav v-if="fails.length >= limit && failures.length !== 0" class="mt-3">
            <ul class="pagination justify-content-center">
                <li class="page-item" :class="{'disabled': page===1}">
                    <a @click.prevent="gotoPage(page-1)" :disabled="page===1" class="page-link" href="#" :aria-label="$t('aria_previous')">
                        <span aria-hidden="true">&laquo;</span>
                        <span class="sr-only">{{ $t('aria_previous') }}</span>
                    </a>
                </li>
                <li v-for="n in maxPages" class="page-item" :class="{'active': page === n}">
                    <a @click.prevent="gotoPage(n)" class="page-link" href="#">{{n}}</a>
                </li>
                <li class="page-item" :class="{'disabled': fails.length < limit}">
                    <a @click.prevent="gotoPage(page+1)" :disabled="fails.length < limit" class="page-link" href="#" :aria-label="$t('aria_next')">
                        <span aria-hidden="true">&raquo;</span>
                        <span class="sr-only">{{ $t('aria_next') }}</span>
                    </a>
                </li>
            </ul>
        </nav>
        <div v-if="failures.length > 0" class="text-center mt-3">
            <span>{{failures.length}} {{failures.length === 1 ? $t('failure_singular') : $t('failures')}} {{ $t('displayed') }}</span>
            <span v-if="search || show_checkins" class="text-muted ml-2">{{ $t('filtered_from_in_date_range', { count: fails.length }) }}</span>
        </div>

    </div>
</template>

<script>
import Api from "../../API";
import flatPickr from 'vue-flatpickr-component';
import 'flatpickr/dist/flatpickr.css';

export default {
    name: 'Failures',
      components: {
        flatPickr
      },
    data() {
        return {
          loading: true,
          search: "",
          show_checkins: false,
          service: null,
          fails: [],
          limit: 64,
          offset: 0,
          page: 1,
          start_time: this.nowSubtract(216000).toISOString(),
          end_time: this.nowSubtract(0).toISOString(),
        }
    },
      watch: {
        '$route': {
          handler: 'reloadTimes',
          immediate: false
        },
        search() {
          // Reset to page 1 when search changes
          this.page = 1
          this.offset = 0
        },
        show_checkins() {
          // Reset to page 1 when checkin filter changes
          this.page = 1
          this.offset = 0
        }
      },
      computed: {
        failures() {
          let sorted = this.fails
          if (this.show_checkins) {
            sorted = sorted.filter(f => f.method === "checkin");
          } else {
            sorted = sorted.filter(f => f.method !== "checkin");
          }
          if (this.search !== "") {
            sorted = sorted.filter(f => f.issue.toLowerCase().includes(this.search));
          }
          return sorted
        },
        // The API doesn't report a total, so number the pages seen so far,
        // plus the next one when this page is full
        maxPages() {
          return this.page + (this.fails.length >= this.limit ? 1 : 0)
        }
      },
      async created() {
        this.service = await Api.service(this.$route.params.id)
        await this.gotoPage(1)
      },
    methods: {
      async delete() {
        await Api.service_failures_delete(this.service)
        this.service = await Api.service(this.service.id)
        await this.load()
      },
      async deleteFailures() {
        const modal = {
          visible: true,
          title: this.$t('delete_failures'),
          body: this.$t('confirm_delete_all_failures', { title: this.service.title }),
          btnColor: "btn-danger",
          btnText: this.$t('delete_failures'),
          func: () => this.delete(),
        }
        this.$store.commit("setModal", modal)
      },
      async gotoPage(page) {
        this.page = page;
        this.offset = (page-1) * this.limit;
        await this.load()
      },
      async reloadTimes() {
        // Reset to page 1 when route changes
        this.page = 1
        this.offset = 0
        await this.load()
      },
      async performSearch() {
        // Reset to page 1 when performing a new search
        this.page = 1
        this.offset = 0
        await this.load()
      },
      async load() {
        this.loading = true
        this.fails = await Api.service_failures(this.service.id, this.toUnix(this.parseISO(this.start_time)), this.toUnix(this.parseISO(this.end_time)), this.limit, this.offset)
        this.loading = false
      }
    }
}
</script>
