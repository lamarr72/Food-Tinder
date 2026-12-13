async function req(url, method = "GET", body = null) {
    const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : null,
    });
    const text = await res.text();
    let json = {};
    try { json = JSON.parse(text); } catch {}
    if (!res.ok) throw new Error(json.detail || `Ошибка сервера (${res.status}): проверьте подключение к БД`);
    return json;
}

async function getUserId() {
    let token = localStorage.getItem("token");
    if (!token) {
        const sid = localStorage.getItem("sid") || ("guest_" + crypto.randomUUID());
        localStorage.setItem("sid", sid);
        const res = await req("/auth/guest", "POST", { session_id: sid });
        token = res.access_token;
        localStorage.setItem("token", token);
    }
    return Number(JSON.parse(atob(token.split(".")[1])).sub);
}

document.addEventListener("DOMContentLoaded", async () => {
    const userId = await getUserId();

    // 1. Лента (new_index.html)
    const nameEl = document.querySelector(".dish-name .name");
    if (nameEl) {
        let dishes = (await req(`/feed/?user_id=${userId}`)).data;

        const show = () => {
            const d = dishes[0];
            if (!d) return (nameEl.textContent = "Блюда закончились");
            nameEl.textContent = d.name;
            document.querySelector(".dish-image img").src = d.images?.[0]?.image_url || "./image.jpg";
            document.querySelector(".list-ingredients").innerHTML = d.ingredients
                .map((i) => `<li><span>${i.name}</span> <strong>${i.quantity} ${i.unit}</strong></li>`).join("");
            document.querySelector(".list-recipe").innerHTML = d.steps
                .map((s) => `<li>${s.description}</li>`).join("");
        };

        const swipe = async (reaction) => {
            const d = dishes.shift();
            if (!d) return;
            show();
            await req("/feed/swipe", "POST", { user_id: userId, dish_id: d.id, reaction });
            if (!dishes.length) {
                dishes = (await req(`/feed/?user_id=${userId}`)).data;
                show();
            }
        };

        document.querySelector(".not-like-button")?.addEventListener("click", () => swipe("dislike"));
        document.querySelector(".favorite-button")?.addEventListener("click", () => swipe("favorite"));
        document.querySelector(".like-button")?.addEventListener("click", () => swipe("like"));
        show();
    }


    // 2. Вход и регистрация (login.html / registration.html)
    document.querySelector(".entrance-block button")?.addEventListener("click", async (e) => {
        e.preventDefault();
        const inputs = document.querySelectorAll(".input-block input");
        const isReg = inputs.length === 3;
        const url = isReg ? "/auth/register" : "/auth/login";
        const body = isReg
            ? { session_id: localStorage.getItem("sid"), email: inputs[0].value, password: inputs[1].value }
            : { email: inputs[0].value, password: inputs[1].value };

        const res = await req(url, "POST", body);
        localStorage.setItem("token", res.access_token);
        location.href = "./new_index.html";
    });
});