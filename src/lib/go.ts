export function go(router: { push: (href: string) => void }, href: string) {
  const [page, hash] = href.split("#");
  if (!hash || page !== window.location.pathname) {
    router.push(href);
    return;
  }
  window.location.hash = hash;
  window.dispatchEvent(new Event("hashchange"));
}
