import axios from 'axios'

// Form-encodes a flat object the way Node's old 'querystring' module did:
// null/undefined become empty strings, arrays become repeated keys.
const qs = {
  stringify(obj) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(obj || {})) {
      const values = Array.isArray(value) ? value : [value]
      for (const v of values) {
        params.append(key, v === null || v === undefined ? '' : String(v))
      }
    }
    return params.toString()
  }
}
axios.defaults.withCredentials = true

const tokenKey = "statping_auth";

class Api {
  constructor() {
    this.version = "0.91.0";
    this.commit = "af002e76f104f3ce2077abb9434f7c3f587b8cad";
  }

  async oauth() {
    const oauth = axios.get('api/oauth').then(response => (response.data))
    return oauth
  }

  async core() {
    const core = axios.get('api').then(response => (response.data))
    if (core.allow_reports) {
      await this.sentry_init()
    }
    return core
  }

  async core_save(obj) {
    return axios.post('api/core', obj).then(response => (response.data))
  }

  async oauth_save(obj) {
    return axios.post('api/oauth', obj).then(response => (response.data))
  }

  async setup_save(data) {
    return axios.post('api/setup', qs.stringify(data)).then(response => (response.data))
  }

  async services() {
    return axios.get('api/services').then(response => (response.data))
  }

  async service(id) {
    return axios.get('api/services/' + id).then(response => (response.data))
  }

  async service_create(data) {
    return axios.post('api/services', data).then(response => (response.data))
  }

  async service_update(data) {
    return axios.post('api/services/' + data.id, data).then(response => (response.data))
  }

  async service_hits(id, start, end, group, fill = true) {
    return axios.get('api/services/' + id + '/hits_data?start=' + start + '&end=' + end + '&group=' + group + '&fill=' + fill).then(response => (response.data))
  }

  async service_ping(id, start, end, group, fill = true) {
    return axios.get('api/services/' + id + '/ping_data?start=' + start + '&end=' + end + '&group=' + group + '&fill=' + fill).then(response => (response.data))
  }

  async service_failures_data(id, start, end, group, fill = true) {
    return axios.get('api/services/' + id + '/failure_data?start=' + start + '&end=' + end + '&group=' + group + '&fill=' + fill).then(response => (response.data))
  }

  async service_uptime(id, start, end) {
    return axios.get('api/services/' + id + '/uptime_data?start=' + start + '&end=' + end).then(response => (response.data))
  }

  async service_heatmap(id, start, end, group) {
    return axios.get('api/services/' + id + '/heatmap').then(response => (response.data))
  }

  async service_failures(id, start, end, limit = 999, offset = 0) {
    return axios.get('api/services/' + id + '/failures?start=' + start + '&end=' + end + '&limit=' + limit + '&offset=' + offset).then(response => (response.data))
  }

  async service_failures_delete(service) {
    return axios.delete('api/services/' + service.id + '/failures').then(response => (response.data))
  }

  async service_delete(id) {
    return axios.delete('api/services/' + id).then(response => (response.data))
  }

  async services_reorder(data) {
    return axios.post('api/reorder/services', data).then(response => (response.data))
  }

  async checkins() {
    return axios.get('api/checkins').then(response => (response.data))
  }

  async groups() {
    return axios.get('api/groups').then(response => (response.data))
  }

  async groups_reorder(data) {
    return axios.post('api/reorder/groups', data).then(response => (response.data))
  }

  async group_delete(id) {
    return axios.delete('api/groups/' + id).then(response => (response.data))
  }

  async group_create(data) {
    return axios.post('api/groups', data).then(response => (response.data))
  }

  async group_update(data) {
    return axios.post('api/groups/' + data.id, data).then(response => (response.data))
  }

  async users() {
    return axios.get('api/users').then(response => (response.data))
  }

  async user_create(data) {
    return axios.post('api/users', data).then(response => (response.data))
  }

  async user_update(data) {
    return axios.post('api/users/' + data.id, data).then(response => (response.data))
  }

  async user_delete(id) {
    return axios.delete('api/users/' + id).then(response => (response.data))
  }

  async me() {
    return axios.get('api/me').then(response => (response.data))
  }

  // API keys. userId null/undefined = the logged-in user's own keys
  // (api/me/keys); otherwise an admin managing that user's keys.
  apiKeysBase(userId) {
    return userId ? `api/users/${userId}/keys` : 'api/me/keys'
  }

  async api_keys(userId) {
    return axios.get(this.apiKeysBase(userId)).then(response => (response.data))
  }

  async api_key_create(userId, data) {
    return axios.post(this.apiKeysBase(userId), data).then(response => (response.data))
  }

  async api_key_update(userId, key) {
    return axios.post(`${this.apiKeysBase(userId)}/${key.id}`, {name: key.name, expires_at: key.expires_at}).then(response => (response.data))
  }

  async api_key_delete(userId, keyId) {
    return axios.delete(`${this.apiKeysBase(userId)}/${keyId}`).then(response => (response.data))
  }

  async incident_updates(incident) {
    return axios.get('api/incidents/' + incident.id + '/updates').then(response => (response.data))
  }

  async incident_update_create(update) {
    return axios.post('api/incidents/' + update.incident + '/updates', update).then(response => (response.data))
  }

  async incident_update_delete(update) {
    return axios.delete('api/incidents/' + update.incident + '/updates/' + update.id).then(response => (response.data))
  }

  async incidents_all() {
    return axios.get('api/incidents').then(response => (response.data))
  }

  async incidents_archived() {
    return axios.get('api/incidents/archived').then(response => (response.data))
  }

  async incidents_service(id) {
    return axios.get('api/services/' + id + '/incidents').then(response => (response.data))
  }

  async incident_create(service_id, data) {
    return axios.post('api/services/' + service_id + '/incidents', data).then(response => (response.data))
  }

  async incident_create_global(data) {
    return axios.post('api/incidents', { ...data, service: 0 }).then(response => (response.data))
  }

  async incident_delete(incident) {
    return axios.delete('api/incidents/' + incident.id).then(response => (response.data))
  }

  async incident_update(incident, data) {
    return axios.post('api/incidents/' + incident.id, data).then(response => (response.data))
  }

  async incident_archive(incident, archived) {
    return axios.post('api/incidents/' + incident.id + '/archive', { archived }).then(response => (response.data))
  }

  async checkin(api) {
    return axios.get('api/checkins/' + api).then(response => (response.data))
  }

  async checkin_create(data) {
    return axios.post('api/checkins', data).then(response => (response.data))
  }

  async checkin_delete(checkin) {
    return axios.delete('api/checkins/' + checkin.api_key).then(response => (response.data))
  }

  async messages() {
    return axios.get('api/messages').then(response => (response.data))
  }

  async message_create(data) {
    return axios.post('api/messages', data).then(response => (response.data))
  }

  async message_update(data) {
    return axios.post('api/messages/' + data.id, data).then(response => (response.data))
  }

  async message_delete(id) {
    return axios.delete('api/messages/' + id).then(response => (response.data))
  }

  async group(id) {
    return axios.get('api/groups/' + id).then(response => (response.data))
  }

  async notifiers() {
    return axios.get('api/notifiers').then(response => (response.data))
  }

  async notifier_save(data) {
    return axios.post('api/notifier/' + data.method, data).then(response => (response.data))
  }

  async notifier_test(data, notifier) {
    return axios.post('api/notifier/' + notifier + '/test', data).then(response => (response.data))
  }

  async renewApiKeys() {
    return axios.get('api/renew').then(response => (response.data))
  }

  async logs() {
    return axios.get('api/logs').then(response => (response.data)) || []
  }

  async logs_last() {
    return axios.get('api/logs/last').then(response => (response.data))
  }

  async theme() {
    return axios.get('api/theme').then(response => (response.data))
  }

  async theme_generate(create = true) {
    if (create) {
      return axios.get('api/theme/create').then(response => (response.data))
    } else {
      return axios.delete('api/theme').then(response => (response.data))
    }
  }

  async theme_save(data) {
    return axios.post('api/theme', data).then(response => (response.data))
  }

  async import(data) {
    return axios.post('api/settings/import', data).then(response => (response.data))
  }

  async check_token(token) {
    const f = {token: token}
    return axios.post('api/users/token', qs.stringify(f)).then(response => (response.data))
  }

  async login(username, password) {
    const f = {username: username, password: password}
    return axios.post('api/login', qs.stringify(f)).then(response => (response.data))
  }

  async logout() {
    return axios.get('api/logout').then(response => (response.data))
  }

  async scss_base() {
    return await axios({
      url: '/scss/base.scss',
      method: 'GET',
      responseType: 'blob'
    }).then((response) => {
      const reader = new window.FileReader();
      return reader.readAsText(response.data)
    })
  }

  async configs() {
    return axios.get('api/settings/configs').then(response => (response.data)) || []
  }

  async configs_save(data) {
    return axios.post('api/settings/configs', data).then(response => (response.data)) || []
  }

  token() {
    return $cookies.get(tokenKey);
  }

  authToken() {
    const tk = $cookies.get(tokenKey)
    if (tk) {
      return {'Authorization': 'Bearer ' + tk};
    } else {
      return {};
    }
  }

  async github_release() {
    return fetch('https://api.github.com/repos/statping-next/statping-next/releases/latest').then(response => response.json())
  }

  async allActions(...all) {
    await axios.all([all])
  }

}
const api = new Api()
export default api
