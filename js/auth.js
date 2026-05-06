const MSAL_CDN_CANDIDATES = [
  "https://alcdn.msauth.net/browser/2.38.3/js/msal-browser.min.js",
  "https://cdn.jsdelivr.net/npm/@azure/msal-browser@2.38.3/lib/msal-browser.min.js",
  "https://unpkg.com/@azure/msal-browser@2.38.3/lib/msal-browser.min.js",
];

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureMsalLoaded() {
  if (!window.msal?.PublicClientApplication) {
    let loaded = false;
    let lastError = null;
    for (const src of MSAL_CDN_CANDIDATES) {
      try {
        await loadScript(src);
        loaded = true;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!loaded && lastError) {
      throw lastError;
    }
  }
  if (!window.msal?.PublicClientApplication) {
    throw new Error(
      "MSAL library failed to load from all CDNs. Your environment likely blocks external scripts. Host msal-browser.min.js locally and load it from your web resource domain."
    );
  }
}

export async function createAuthController(authConfig, scopes) {
  await ensureMsalLoaded();

  const { PublicClientApplication, LogLevel } = window.msal;
  const msalInstance = new PublicClientApplication({
    auth: {
      clientId: authConfig.clientId,
      authority: authConfig.authority,
      redirectUri: authConfig.redirectUri,
    },
    cache: {
      cacheLocation: "sessionStorage",
      storeAuthStateInCookie: false,
    },
    system: {
      loggerOptions: {
        logLevel: LogLevel.Warning,
      },
    },
  });

  await msalInstance.initialize();

  const redirectResult = await msalInstance.handleRedirectPromise();
  if (redirectResult?.account) {
    msalInstance.setActiveAccount(redirectResult.account);
  }

  const existingAccounts = msalInstance.getAllAccounts();
  if (!msalInstance.getActiveAccount() && existingAccounts.length > 0) {
    msalInstance.setActiveAccount(existingAccounts[0]);
  }

  let interactionActive = false;

  async function login() {
    if (interactionActive) {
      throw new Error("interaction_in_progress");
    }
    interactionActive = true;
    await msalInstance.loginRedirect({ scopes });
    return null;
  }

  async function getAccessToken() {
    const account = msalInstance.getActiveAccount() ?? msalInstance.getAllAccounts()[0];
    if (!account) {
      throw new Error("No signed-in account. Login required.");
    }

    try {
      const silent = await msalInstance.acquireTokenSilent({ scopes, account });
      return silent.accessToken;
    } catch (error) {
      const code = error?.errorCode || error?.name || "";
      // Do not start interactive auth automatically from data calls.
      if (
        code.includes("interaction") ||
        code.includes("consent") ||
        code.includes("login") ||
        code.includes("monitor_window_timeout")
      ) {
        throw new Error("AUTH_INTERACTION_REQUIRED");
      }
      throw error;
    }
  }

  async function logout() {
    if (interactionActive) {
      return;
    }
    const account = msalInstance.getActiveAccount() ?? msalInstance.getAllAccounts()[0];
    if (account) {
      interactionActive = true;
      await msalInstance.logoutRedirect({ account });
    }
  }

  function getActiveAccount() {
    return msalInstance.getActiveAccount() ?? msalInstance.getAllAccounts()[0] ?? null;
  }

  return { login, logout, getAccessToken, getActiveAccount };
}
