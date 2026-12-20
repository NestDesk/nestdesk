const { App, InAppBrowser } = window.Capacitor.Plugins;
const login = "https://www.nestdesk.in/login";
const statusText = document.querySelector("#status");
const actions = document.querySelector("#actions");
let pendingUrl = login;
let activeUrl;

// Explicit Android intents can supply arbitrary data even with verified App Links.
function launchUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin !== new URL(login).origin || url.username || url.password) return login;
    if (["/auth/callback", "/reset-password", "/tenant/register", "/join"].includes(url.pathname)
        || url.pathname.startsWith("/join/")) return url.href;
  } catch {
    // Normal icon launches have no URL.
  }
  return login;
}

function showActions(message) {
  activeUrl = undefined;
  statusText.textContent = message;
  actions.hidden = false;
}

async function openNestDesk(url) {
  if (activeUrl === url) return;
  pendingUrl = url;
  if (!navigator.onLine) {
    showActions("You’re offline. Connect to the internet and try again.");
    return;
  }
  activeUrl = url;
  statusText.textContent = "Opening NestDesk…";
  actions.hidden = true;
  try {
    // The hosted Next.js site runs outside the local Capacitor plugin bridge.
    await InAppBrowser.openInWebView({
      url,
      options: {
        showToolbar: false,
        showURL: false,
        clearCache: false,
        clearSessionCache: false,
        android: { hardwareBack: true, isIsolated: true },
      },
    });
    pendingUrl = login;
  } catch {
    showActions("Couldn’t open NestDesk. Try again or use your browser.");
  }
}

document.querySelector("#retry").onclick = () => openNestDesk(pendingUrl);
document.querySelector("#browser").onclick = () =>
  InAppBrowser.openInExternalBrowser({ url: login }).catch(() =>
    showActions("No browser available. Try opening NestDesk again."));

InAppBrowser.addListener("browserClosed", () => showActions("Manage your property or check your stay."));
App.addListener("appUrlOpen", ({ url }) => openNestDesk(launchUrl(url)));
App.getLaunchUrl()
  .catch(() => undefined)
  .then((link) => {
    // Android can also deliver a cold-start link through appUrlOpen.
    if (!activeUrl) return openNestDesk(launchUrl(link?.url));
  });
