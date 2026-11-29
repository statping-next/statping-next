const Index = () => import(/* webpackChunkName: "index" */ '@/pages/Index')
const Dashboard = () => import(/* webpackChunkName: "dashboard" */ '@/pages/Dashboard')
const DashboardIndex = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/DashboardIndex')
const DashboardUsers = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/DashboardUsers')
const DashboardServices = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/DashboardServices')
const DashboardMessages = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/DashboardMessages')
const EditService = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/EditService')
const Logs = () => import(/* webpackChunkName: "dashboard" */ '@/pages/Logs')
const Help = () => import(/* webpackChunkName: "dashboard" */ '@/pages/Help')
const Settings = () => import(/* webpackChunkName: "dashboard" */ '@/pages/Settings')
const Login = () => import(/* webpackChunkName: "index" */ '@/pages/Login')
const Service = () => import(/* webpackChunkName: "index" */ '@/pages/Service')
const IncidentHistory = () => import(/* webpackChunkName: "index" */ '@/pages/IncidentHistory')
const Setup = () => import(/* webpackChunkName: "index" */ '@/forms/Setup')
const Checkins = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/Checkins')
const Failures = () => import(/* webpackChunkName: "dashboard" */ '@/components/Dashboard/Failures')
const NotFound = () => import(/* webpackChunkName: "index" */ '@/pages/NotFound')
const Importer = () => import(/* webpackChunkName: "index" */ '@/components/Dashboard/Importer')
const Account = () => import(/* webpackChunkName: "index" */ '@/pages/Account')
const ApiKeys = () => import(/* webpackChunkName: "dashboard" */ '@/components/Elements/ApiKeys')

import VueRouter from "vue-router";
import Api from "./API";
import store from "./store";
import i18n from "./i18n";

const Loading = {
  template: '<div class="jumbotron">{{ $t("loading") }}</div>'
}

const routes = [
  {
    path: '/setup',
    name: 'Setup',
    component: Setup,
    meta: {
      titleKey: 'page_title_setup',
    }
  },
  {
    path: '/',
    name: 'Index',
    component: Index,
  },
  {
    path: '/dashboard',
    component: Dashboard,
    meta: {
      requiresAuth: true,
      requiresAdmin: true,
      titleKey: 'page_title_dashboard',
    },
    // Entire /dashboard is admin-only: beforeEnter enforces auth + admin
    beforeEnter: async (to, from, next) => {
      if (to.matched.some(record => record.meta.requiresAuth)) {
        if (to.path !== '/login') {
          if(store.getters.loggedIn) {
            next()
            return
          }
          const token = $cookies.get('statping_auth')
          if (!token) {
            next('/login')
            return
          }
          try {
            const jwt = await Api.check_token(token)
            store.commit('setAdmin', jwt.admin)
            if (jwt.admin) {
              store.commit('setLoggedIn', true)
              store.commit('setUser', true)
            } else {
              store.commit('setLoggedIn', false)
              next('/login')
              return
            }
          } catch (e) {
            console.error(e)
            next('/login')
            return
          }
        }
        next()
      } else {
        next()
      }
    },
    children: [{
      path: '',
      redirect: 'status',
    },{
      path: 'status',
      component: DashboardIndex,
      meta: {
        requiresAuth: true,
        title: 'Statping - Status',
      }
    },{
      path: 'users',
      component: DashboardUsers,
      loading: Loading,
        meta: {
            requiresAuth: true,
            titleKey: 'page_title_users',
        }
    },{
      path: 'services',
      component: DashboardServices,
        meta: {
            requiresAuth: true,
          titleKey: 'page_title_services',
        }
    },{
      path: 'create_service',
      component: EditService,
        meta: {
            requiresAuth: true,
          title: 'Statping - Create Service',
        }
    },{
      path: 'edit_service/:id',
      component: EditService,
      meta: {
        requiresAuth: true,
        titleKey: 'page_title_edit_service',
      }
    },{
      path: 'service/:id/incidents',
      redirect: to => ({ path: '/dashboard/incidents', query: { service: to.params.id } }),
    },{
      path: 'service/:id/checkins',
      component: Checkins,
      meta: {
        requiresAuth: true,
        title: 'Statping - Checkins',
      }
    },{
      path: 'service/:id/failures',
      component: Failures,
      meta: {
        requiresAuth: true,
        titleKey: 'page_title_service_failures',
      }
    },{
      path: 'incidents',
      component: DashboardMessages,
        meta: {
            requiresAuth: true,
          title: 'Statping - Incidents',
        }
    },{
      path: 'settings',
      component: Settings,
        meta: {
            requiresAuth: true,
          titleKey: 'page_title_settings',
        }
    },{
      path: 'logs',
      component: Logs,
        meta: {
            requiresAuth: true,
          title: 'Statping - Logs',
        }
    },{
      path: 'help',
      component: Help,
        meta: {
            requiresAuth: true,
          titleKey: 'page_title_help',
        }
    },{
      path: 'api_keys',
      component: ApiKeys,
      meta: {
        requiresAuth: true,
        titleKey: 'page_title_api_keys',
      }
    },{
      path: 'import',
      component: Importer,
      meta: {
        requiresAuth: true,
        title: 'Statping - Import',
      }
    }]
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: {
      titleKey: 'page_title_login',
    }
  },
  {
    // Any logged-in user (admin or not) manages their own account here
    path: '/account',
    name: 'Account',
    component: Account,
    meta: {
      titleKey: 'page_title_account',
    },
    beforeEnter: async (to, from, next) => {
      const token = $cookies.get('statping_auth')
      if (!token) {
        next('/login')
        return
      }
      try {
        const jwt = await Api.check_token(token)
        if (!jwt || jwt.error || !jwt.username) {
          next('/login')
          return
        }
        store.commit('setAdmin', jwt.admin)
        next()
      } catch (e) {
        console.error(e)
        next('/login')
      }
    },
  },
  { path: '/logout', redirect: '/' },
  {
    path: '/service/:id',
    name: 'Service',
    component: Service,
    props: true
  },
  {
    path: '/incidents',
    name: 'IncidentHistory',
    component: IncidentHistory,
    meta: { titleKey: 'incident_history' }
  },
  {
    path: '*',
    component: NotFound,
    name: 'NotFound',
  }
];

const router = new VueRouter({
    mode: 'history',
    scrollBehavior (to, from, savedPosition) {
      if (savedPosition) {
        return savedPosition
      } else {
        return { x: 0, y: 0 }
      }
    },
    routes
})

router.beforeEach((to, from, next) => {
  const nearestWithTitle = to.matched.slice().reverse().find(r => r.meta && (r.meta.title || r.meta.titleKey));
  const nearestWithMeta = to.matched.slice().reverse().find(r => r.meta && r.meta.metaTags);
  const previousNearestWithMeta = from.matched.slice().reverse().find(r => r.meta && r.meta.metaTags);
  if (nearestWithTitle) {
    document.title = nearestWithTitle.meta.titleKey ? i18n.t(nearestWithTitle.meta.titleKey) : nearestWithTitle.meta.title;
  } else if (to.path === '/' || to.name === 'Index') {
    document.title = (store.getters.core && store.getters.core.name) ? store.getters.core.name : i18n.t('app_name');
  }
  Array.from(document.querySelectorAll('[data-vue-router-controlled]')).map(el => el.parentNode.removeChild(el));
  if (!nearestWithMeta) return next();
  nearestWithMeta.meta.metaTags.map(tagDef => {
    const tag = document.createElement('meta');
    Object.keys(tagDef).forEach(key => {
      tag.setAttribute(key, tagDef[key]);
    });
    tag.setAttribute('data-vue-router-controlled', '');
    return tag;
  })
    .forEach(tag => document.head.appendChild(tag));
  next();
});

export default router
