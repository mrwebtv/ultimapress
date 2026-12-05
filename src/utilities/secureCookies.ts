import { getServerSideURL } from './getURL'

/**
 * Login and basket cookies get the Secure flag (sent over HTTPS only) whenever the site's own
 * address is https (DOMAIN or SITE_URL is set). A site still opened on http://server-IP keeps
 * working: browsers refuse to store Secure cookies over plain http, so the flag is only added
 * where HTTPS is in use. Read at run time, so a site that adds its domain later gets it.
 */
export const useSecureCookies = () => getServerSideURL().startsWith('https://')
