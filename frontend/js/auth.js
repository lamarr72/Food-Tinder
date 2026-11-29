import { api, parseJwt } from "./api.js";

function getOrCreateSessionId() {
    let sessionId = localStorage.getItem("session_id");
    if (!sessionId || sessionId.length < 10) {
        sessionId = "guest_" + crypto.randomUUID();
        localStorage.setItem("session_id", sessionId);
    }
    return sessionId;
}

export const authState = {
    userId: null,
    isGuest: true,
    email: null,
};

export async function initAuth() {
    const token = localStorage.getItem("access_token");
    if (token) {
        const payload = parseJwt(token);
        if (payload && payload.exp * 1000 > Date.now()) {
            authState.userId = Number(payload.sub);
            authState.isGuest = Boolean(payload.is_guest);
            authState.email = localStorage.getItem("user_email");
            return authState;
        }
    }

    const sessionId = getOrCreateSessionId();
    const res = await api.loginGuest(sessionId);
    saveToken(res.access_token, null);
    return authState;
}

export function saveToken(token, email) {
    localStorage.setItem("access_token", token);
    const payload = parseJwt(token);
    authState.userId = Number(payload.sub);
    authState.isGuest = Boolean(payload.is_guest);

    if (email) {
        localStorage.setItem("user_email", email);
        authState.email = email;
    } else if (authState.isGuest) {
        localStorage.removeItem("user_email");
        authState.email = null;
    }
}

export async function logoutToGuest() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_email");
    const newSessionId = "guest_" + crypto.randomUUID();
    localStorage.setItem("session_id", newSessionId);

    const res = await api.loginGuest(newSessionId);
    saveToken(res.access_token, null);
    return authState;
}