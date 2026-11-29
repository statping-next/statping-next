<template>
    <div class="card contain-card mb-3">
        <div class="card-header">
            {{ title || $t('api_keys') }}
        </div>
        <div class="card-body">
            <p class="text-muted small">{{ $t('api_keys_desc') }}</p>

            <div v-if="error" class="alert alert-danger">{{ error }}</div>

            <!-- shown once, right after a key is created -->
            <div v-if="newKey" class="alert alert-warning">
                <strong>{{ $t('api_key_created_notice') }}</strong>
                <div class="input-group mt-2">
                    <input :value="newKey.key" type="text" class="form-control text-monospace" readonly>
                    <div class="input-group-append copy-btn">
                        <button @click.prevent="copy(newKey.key)" class="btn btn-outline-secondary" type="button">{{ $t('copy') }}</button>
                    </div>
                </div>
                <button @click.prevent="newKey = null" class="btn btn-sm btn-outline-secondary mt-2" type="button">{{ $t('api_key_dismiss') }}</button>
            </div>

            <table class="table table-striped" v-if="keys.length">
                <thead>
                <tr>
                    <th scope="col">{{ $t('name') }}</th>
                    <th scope="col" class="d-none d-md-table-cell">{{ $t('api_key') }}</th>
                    <th scope="col" class="d-none d-lg-table-cell">{{ $t('created') }}</th>
                    <th scope="col">{{ $t('api_key_expires') }}</th>
                    <th scope="col" class="d-none d-md-table-cell">{{ $t('api_key_last_used') }}</th>
                    <th scope="col"></th>
                </tr>
                </thead>
                <tbody>
                <tr v-for="key in keys" :key="key.id">
                    <template v-if="editing && editing.id === key.id">
                        <td colspan="5">
                            <div class="form-row">
                                <div class="col-12 col-md-5 mb-2">
                                    <input v-model="editing.name" type="text" class="form-control form-control-sm" maxlength="100" :placeholder="$t('api_key_name_placeholder')">
                                </div>
                                <div class="col-12 col-md-4 mb-2">
                                    <select v-model="editing.expiry" class="form-control form-control-sm">
                                        <option value="keep">{{ $t('api_key_keep_expiry') }}</option>
                                        <option v-for="opt in expiryOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                                    </select>
                                </div>
                                <div class="col-12 col-md-3 mb-2" v-if="editing.expiry === 'custom'">
                                    <input v-model="editing.customDate" type="date" :min="tomorrow" class="form-control form-control-sm">
                                </div>
                            </div>
                        </td>
                        <td class="text-right text-nowrap">
                            <div class="btn-group">
                                <button @click.prevent="saveEdit" :disabled="!editing.name.trim()" class="btn btn-sm btn-primary">{{ $t('save') }}</button>
                                <button @click.prevent="editing = null" class="btn btn-sm btn-outline-secondary">{{ $t('api_key_cancel') }}</button>
                            </div>
                        </td>
                    </template>
                    <template v-else>
                        <td>{{ key.name }}</td>
                        <td class="d-none d-md-table-cell"><code>{{ key.prefix }}…</code></td>
                        <td class="d-none d-lg-table-cell">{{ shortDate(key.created_at) }}</td>
                        <td>
                            <span v-if="!key.expires_at" class="text-muted">{{ $t('api_key_never') }}</span>
                            <span v-else-if="isExpired(key)" class="badge badge-danger">{{ $t('api_key_expired') }} {{ shortDate(key.expires_at) }}</span>
                            <span v-else>{{ shortDate(key.expires_at) }}</span>
                        </td>
                        <td class="d-none d-md-table-cell">
                            <span v-if="key.last_used_at">{{ shortDate(key.last_used_at) }}</span>
                            <span v-else class="text-muted">{{ $t('api_key_never') }}</span>
                        </td>
                        <td class="text-right text-nowrap">
                            <div class="btn-group">
                                <button @click.prevent="startEdit(key)" class="btn btn-sm btn-outline-secondary">{{ $t('edit') }}</button>
                                <button @click.prevent="confirmDelete(key)" class="btn btn-sm btn-danger" :aria-label="$t('api_key_delete')">
                                    <font-awesome-icon icon="times"/>
                                </button>
                            </div>
                        </td>
                    </template>
                </tr>
                </tbody>
            </table>
            <p v-else-if="loaded" class="text-muted">{{ $t('api_keys_none') }}</p>

            <form @submit.prevent="create" class="form-row align-items-end mt-3">
                <div class="col-12 col-md-5 mb-2">
                    <label class="small mb-1">{{ $t('api_key_name') }}</label>
                    <input v-model="form.name" type="text" class="form-control" maxlength="100" :placeholder="$t('api_key_name_placeholder')">
                </div>
                <div class="col-12 col-md-3 mb-2">
                    <label class="small mb-1">{{ $t('api_key_expires') }}</label>
                    <select v-model="form.expiry" class="form-control">
                        <option v-for="opt in expiryOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                    </select>
                </div>
                <div class="col-12 col-md-2 mb-2" v-if="form.expiry === 'custom'">
                    <input v-model="form.customDate" type="date" :min="tomorrow" class="form-control">
                </div>
                <div class="col-12 col-md-2 mb-2">
                    <button type="submit" class="btn btn-primary btn-block" :disabled="loading || !form.name.trim() || (form.expiry === 'custom' && !form.customDate)">
                        {{ $t('api_key_create') }}
                    </button>
                </div>
            </form>
        </div>
    </div>
</template>

<script>
  import Api from "../../API"
  import { format, parseISO } from 'date-fns'

  const DAY = 24 * 60 * 60 * 1000

  export default {
    name: 'ApiKeys',
    props: {
      // null/undefined = the logged-in user's own keys
      userId: {
        type: Number,
        default: null
      },
      title: {
        type: String,
        default: ''
      }
    },
    data () {
      return {
        keys: [],
        loaded: false,
        loading: false,
        error: null,
        newKey: null,
        editing: null,
        form: { name: '', expiry: '90', customDate: '' },
      }
    },
    computed: {
      expiryOptions () {
        return [
          { value: '30', label: this.$t('api_key_days', { n: 30 }) },
          { value: '90', label: this.$t('api_key_days', { n: 90 }) },
          { value: '365', label: this.$t('api_key_days', { n: 365 }) },
          { value: 'never', label: this.$t('api_key_never') },
          { value: 'custom', label: this.$t('api_key_custom_date') },
        ]
      },
      tomorrow () {
        return format(new Date(Date.now() + DAY), 'yyyy-MM-dd')
      }
    },
    watch: {
      userId () {
        this.newKey = null
        this.editing = null
        this.load()
      }
    },
    mounted () {
      this.load()
    },
    methods: {
      shortDate (val) {
        return format(parseISO(val), 'MMM d, yyyy')
      },
      isExpired (key) {
        return key.expires_at && parseISO(key.expires_at) <= new Date()
      },
      // turns an expiry choice into the value sent to the API:
      // an ISO timestamp, or null for "never expires"
      expiryValue (choice, customDate) {
        if (choice === 'never') return null
        if (choice === 'custom') {
          // end of the chosen day, local time
          const d = parseISO(customDate)
          d.setHours(23, 59, 59, 0)
          return d.toISOString()
        }
        return new Date(Date.now() + parseInt(choice, 10) * DAY).toISOString()
      },
      async load () {
        try {
          const keys = await Api.api_keys(this.userId)
          if (keys && keys.error) {
            this.error = keys.error
            return
          }
          this.keys = keys || []
          this.loaded = true
        } catch (e) {
          this.error = e.message
        }
      },
      async create () {
        this.loading = true
        this.error = null
        try {
          const res = await Api.api_key_create(this.userId, {
            name: this.form.name.trim(),
            expires_at: this.expiryValue(this.form.expiry, this.form.customDate),
          })
          if (res.error) {
            this.error = res.error
          } else {
            this.newKey = res.output
            this.form = { name: '', expiry: '90', customDate: '' }
            await this.load()
          }
        } catch (e) {
          this.error = e.message
        }
        this.loading = false
      },
      startEdit (key) {
        this.editing = { id: key.id, name: key.name, expires_at: key.expires_at, expiry: 'keep', customDate: '' }
      },
      async saveEdit () {
        const e = this.editing
        if (e.expiry === 'custom' && !e.customDate) return
        const expires_at = e.expiry === 'keep' ? e.expires_at : this.expiryValue(e.expiry, e.customDate)
        this.error = null
        try {
          const res = await Api.api_key_update(this.userId, { id: e.id, name: e.name.trim(), expires_at })
          if (res.error) {
            this.error = res.error
            return
          }
          this.editing = null
          await this.load()
        } catch (err) {
          this.error = err.message
        }
      },
      confirmDelete (key) {
        this.$store.commit('setModal', {
          visible: true,
          title: this.$t('api_key_delete'),
          body: this.$t('api_key_confirm_delete', { name: key.name }),
          btnColor: 'btn-danger',
          btnText: this.$t('api_key_delete'),
          func: () => this.remove(key),
        })
      },
      async remove (key) {
        this.error = null
        const res = await Api.api_key_delete(this.userId, key.id)
        if (res && res.error) {
          this.error = res.error
        }
        if (this.newKey && this.newKey.id === key.id) {
          this.newKey = null
        }
        await this.load()
      }
    }
  }
</script>
