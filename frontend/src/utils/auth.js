const TOKEN_KEY = "job_applier_token";

export function saveToken(token) {
    sessionStorage.setItem(TOKEN_KEY, token);
}

export function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
}

export function removeToken() {
    sessionStorage.removeItem(TOKEN_KEY);
}

export function logout() {
    removeToken();

    window.dispatchEvent(
        new Event("auth:logout")
    );
}