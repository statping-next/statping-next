<template>
    <div class="container col-md-7 col-sm-12">
        <StickyHeader :visible="true" :admin-mode="true"/>
        <div v-if="modal" class="modal-backdrop"></div>
        <Modal/>
        <div class="content-below-header">
            <h1 class="h3 mb-4">{{ $t('my_account') }}<span v-if="me" class="text-muted"> · {{ me.username }}</span></h1>
            <ApiKeys :title="$t('my_api_keys')"/>
        </div>
    </div>
</template>

<script>
  import Api from "../API"
  import Modal from "@/components/Elements/Modal"
  const StickyHeader = () => import(/* webpackChunkName: "index" */ '@/components/StickyHeader')
  const ApiKeys = () => import(/* webpackChunkName: "index" */ '@/components/Elements/ApiKeys')

  // The logged-in user's own account page. Unlike /dashboard, any user may
  // open it, not just administrators.
  export default {
    name: 'Account',
    components: { Modal, StickyHeader, ApiKeys },
    data () {
      return { me: null }
    },
    computed: {
      modal () {
        return this.$store.getters.modal.visible
      }
    },
    async mounted () {
      const me = await Api.me()
      if (me && !me.error) {
        this.me = me
      }
    }
  }
</script>
