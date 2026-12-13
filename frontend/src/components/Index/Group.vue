<template>
    <div v-if="services.length > 0" class="col-12 full-col-12">
        <h4 v-if="group.name !== 'Empty Group'" class="group_header mb-3 mt-4">{{group.name}}</h4>
        <div v-for="(service, index) in services" v-bind:key="service.id" class="service-entry-wrapper">
            <div class="list-group online_list">
                <router-link :to="serviceLink(service)" class="list-group-item list-group-item-action" style="display: flex; align-items: center; justify-content: space-between; text-decoration: none; height: 3.5rem; transform: none !important; margin: 0 !important; z-index: 0 !important; box-shadow: none !important; position: relative !important;">
                    <span class="no-decoration font-3" style="display: flex; align-items: center;">
                      {{service.name}}
                      <MessagesIcon :messages="service.messages"/>
                    </span>
                    <div style="display: flex; align-items: center; gap: 1em;">
                      <span v-if="smallText[service.id].downFor" class="text-center font-2 service-status-aux" style="display: flex; align-items: baseline;">
                        <span v-if="smallText[service.id].downFor" class="text-danger">{{smallText[service.id].downFor}}</span>
                      </span>
                      <span class="text-center font-2 service-status-aux" style="display: flex; align-items: baseline; margin-right: 1em;">
                        <span class="text-muted">{{smallText[service.id].lastChecked}}</span>
                      </span>
                      <span class="badge text-uppercase" :class="{'bg-success': service.online, 'bg-danger': !service.online }" style="min-width: 70px; text-align: center;">
                          {{service.online ? $t('online') : $t('offline')}}
                      </span>
                    </div>
                </router-link>
            </div>
            <ServiceAnnouncements :service="service"/>
            <IncidentsBlock :service="service"/>
        </div>
    </div>
</template>

<script>
    const GroupServiceFailures = () => import(/* webpackChunkName: "index" */ './GroupServiceFailures');
    const IncidentsBlock = () => import(/* webpackChunkName: "index" */ './IncidentsBlock');
    const ServiceAnnouncements = () => import(/* webpackChunkName: "index" */ './ServiceAnnouncements');
    const MessagesIcon = () => import(/* webpackChunkName: "index" */ '@/components/Index/MessagesIcon')

export default {
  name: 'Group',
  components: {
      IncidentsBlock,
      ServiceAnnouncements,
      GroupServiceFailures,
      MessagesIcon
  },
  props: {
    group: {
      type: Object,
      required: true,
    }
  },
  computed: {
    services() {
      return this.$store.getters.servicesInGroup(this.group.id)
    },
    smallText() {
      return this.services.reduce((acc, service) => {
        // "last checked" = time since the most recent check, regardless of status.
        // Falls back to last_success if last_check is not available.
        const checked = this.secondsSince(service.last_check) ?? this.secondsSince(service.last_success);
        const lastChecked = checked === null
          ? this.$t('never_checked')
          : this.$t('last_checked_ago', { duration: this.formatDuration(checked) });

        // "down for" = time since the first failure of the current downtime
        // Check if service is offline (handle both boolean false and string "false")
        const isOffline = service.online === false || service.online === 'false' || service.online === 0;
        const down = isOffline ? this.secondsSince(service.downtime_started) : null;
        const downFor = down === null
          ? ''
          : this.$t('down_for_duration', { duration: this.formatDuration(down) });

        acc[service.id] = { downFor, lastChecked };
        return acc;
      }, {});
    },
  }
}
</script>

<style scoped>
.service-entry-wrapper {
  margin-bottom: 6px;
}
.service-entry-wrapper:last-child {
  margin-bottom: 0;
}

/* Treat service header + incident as a single hoverable row */
.service-entry-wrapper:hover .list-group-item {
  background-color: #ffffff !important;
}
.dark-theme .service-entry-wrapper:hover .list-group-item {
  background-color: #202328 !important;
}

/* On hover, brighten the dark outer border (announcements and incidents) */
.service-entry-wrapper:hover >>> .incident-nested,
.service-entry-wrapper:hover >>> .service-announcement-nested {
  border-color: #ffffff;
}
.dark-theme .service-entry-wrapper:hover >>> .incident-nested,
.dark-theme .service-entry-wrapper:hover >>> .service-announcement-nested {
  border-color: #202328;
}

/* Down for / last checked: +0.5pt over font-2 */
.service-status-aux {
  font-size: calc(0.8rem + 0.5px);
}
</style>
