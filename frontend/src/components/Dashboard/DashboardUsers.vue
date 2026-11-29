<template>
    <div class="col-12">
        <div class="card contain-card mb-4">
            <div class="card-header">{{ $t('users') }}</div>
            <div class="card-body pt-0">
        <table class="table table-striped">
            <thead>
                <tr>
                    <th scope="col">{{$t('username')}}</th>
                    <th scope="col">{{$t('type')}}</th>
                    <th scope="col" class="d-none d-md-table-cell">{{ $t('last_login') }}</th>
                    <th scope="col" class="d-none d-md-table-cell">Scopes</th>
                    <th scope="col"></th>
                </tr>
            </thead>
            <tbody id="users_table">

            <tr v-for="(user, index) in users" v-bind:key="user.id" >
                <td>{{user.username}}</td>
                <td>
                    <span class="badge text-uppercase" :class="{'badge-danger': user.admin, 'badge-primary': !user.admin}">
                        {{user.admin ? $t('admin') : $t('user')}}
                    </span>
                </td>
              <td class="d-none d-md-table-cell">{{niceDate(user.updated_at)}}</td>
              <td class="d-none d-md-table-cell">{{user.scopes}}</td>
                <td class="text-right">
                    <div class="btn-group">
                        <a @click.prevent="editUser(user, edit)" href="#" class="btn btn-outline-secondary edit-user">
                            <font-awesome-icon icon="user" /> {{$t('edit') }}
                        </a>
                        <a @click.prevent="deleteUser(user)" v-if="index !== 0" href="#" class="btn btn-danger delete-user">
                            <font-awesome-icon icon="times" />
                        </a>
                    </div>
                </td>
            </tr>
            </tbody>
        </table>
            </div>
        </div>

                <FormUser v-if="$store.state.admin" :edit="editChange" :in_user="user"/>
                <ApiKeys v-if="$store.state.admin && user.id" :user-id="user.id" :title="$t('api_keys_for_user', { username: user.username })"/>

    </div>
</template>

<script>
  import Api from "../../API"
  const FormUser = () => import(/* webpackChunkName: "dashboard" */ '@/forms/User')
  const ApiKeys = () => import(/* webpackChunkName: "dashboard" */ '@/components/Elements/ApiKeys')

  export default {
  name: 'DashboardUsers',
    components: {FormUser, ApiKeys},
    data () {
    return {
      edit: false,
      user: {}
    }
  },
      computed: {
        users() {
            return this.$store.getters.users
        }
      },
  methods: {
    editChange(v) {
      this.user = {}
      this.edit = v
    },
    editUser(u, mode) {
      delete(u.password)
      delete(u.confirm_password)
      this.user = u
      this.edit = !mode
    },
    async delete(u) {
      await Api.user_delete(u.id)
      const users = await Api.users()
      this.$store.commit('setUsers', users)
    },
    async deleteUser(u) {
      const modal = {
        visible: true,
        title: this.$t('delete_user'),
        body: this.$t('confirm_delete_user', { username: u.username }),
        btnColor: "btn-danger",
        btnText: this.$t('delete_user'),
        func: () => this.delete(u),
      }
      this.$store.commit("setModal", modal)
    }
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style scoped>
</style>
