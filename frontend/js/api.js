export function parseJwt(token) {
    try {
        const base64Url = token.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split("")
                .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                .join("")
        );
        return JSON.parse(jsonPayload);
    } catch {
        return null;
    }
}

export async function request(url, options = {}) {
    const token = localStorage.getItem("access_token");
    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    const response = await fetch(url, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const msg = typeof data.detail === "string" ? data.detail : "Ошибка запроса к серверу";
        throw new Error(msg);
    }
    return data;
}

export const api = {
    // Auth
    loginGuest: (sessionId) =>
        request("/auth/guest", { method: "POST", body: JSON.stringify({ session_id: sessionId }) }),
    registerUser: (sessionId, email, password) =>
        request("/auth/register", { method: "POST", body: JSON.stringify({ session_id: sessionId, email, password }) }),
    loginUser: (email, password) =>
        request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),

    // Feed
    getFeed: (userId) => request(`/feed/?user_id=${userId}`),
    sendSwipe: (userId, dishId, reaction) =>
        request("/feed/swipe", { method: "POST", body: JSON.stringify({ user_id: userId, dish_id: dishId, reaction }) }),
};