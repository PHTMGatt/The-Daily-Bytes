/** Whether this site can send email. The server marks the page when it can (server/src/lib/pageShell.ts). */
export const siteSendsMail = () => globalThis.document?.documentElement.dataset.mail === 'on';
