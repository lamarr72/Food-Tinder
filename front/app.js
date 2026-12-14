function makeSessionId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return "guest_" + window.crypto.randomUUID();
    }
    return "guest_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 12);
}

async function req(url, method = "GET", body = null) {
    const res = await fetch(url, {
        method,
        cache: "no-store",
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
        const sid = localStorage.getItem("sid") || makeSessionId();;
        localStorage.setItem("sid", sid);
        const res = await req("/auth/guest", "POST", { session_id: sid });
        token = res.access_token;
        localStorage.setItem("token", token);
    }
    return Number(JSON.parse(atob(token.split(".")[1])).sub);
}

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Вход и регистрация (login.html / registration.html)
    const authBtn = document.querySelector(".entrance-block button");
    if (authBtn) {
        authBtn.addEventListener("click", async (e) => {
            e.preventDefault();
            const inputs = document.querySelectorAll(".input-block input");
            const isReg = inputs.length >= 3;
            const email = inputs[0]?.value.trim();
            const password = inputs[1]?.value;

            try {
                if (isReg && inputs[2] && password !== inputs[2].value) {
                    alert("Пароли не совпадают");
                    return;
                }
                const url = isReg ? "/auth/register" : "/auth/login";
                const body = isReg
                    ? { session_id: localStorage.getItem("sid") || makeSessionId(), email, password }
                    : { email, password };

                const res = await req(url, "POST", body);
                const oldSid = localStorage.getItem("sid");
                const oldToken = localStorage.getItem("token");
                let oldFavs = [];
                if (isReg && oldToken) {
                    try {
                        const oldId = JSON.parse(atob(oldToken.split(".")[1])).sub;
                        oldFavs = JSON.parse(localStorage.getItem(`favs_${oldId}`) || "[]");
                    } catch {}
                }

                localStorage.removeItem("token");
                localStorage.removeItem("sid");
                localStorage.removeItem("user_email");
                sessionStorage.clear();

                localStorage.setItem("token", res.access_token);
                localStorage.setItem("user_email", email);
                if (oldSid) localStorage.setItem("sid", oldSid);

                const newId = JSON.parse(atob(res.access_token.split(".")[1])).sub;
                if (isReg && oldFavs.length) {
                    localStorage.setItem(`favs_${newId}`, JSON.stringify(oldFavs));
                }

                location.href = "./new_index.html";
            } catch (err) {
                alert(err.message);
            }
        });
        return;
    }

    const userId = await getUserId();
    const favKey = `favs_${userId}`;
    const seenKey = `seen_${userId}`;
    const seenIds = new Set(JSON.parse(sessionStorage.getItem(seenKey) || "[]"));

    // 2. Главная страница ленты (new_index.html)
    const nameEl = document.querySelector(".dish-name .name");
    if (nameEl) {
        const DIFF = { 1: "Очень легко", 2: "Легко", 3: "Средняя сложность", 4: "Сложно", 5: "Шеф-уровень" };
        let allDishes = ((await req(`/feed/?user_id=${userId}`)).data || [])
            .filter((d) => !seenIds.has(d.id));
        let visibleDishes = [...allDishes];
        let activeCategory = "Для вас";

        const applyFilter = () => {
            visibleDishes = activeCategory === "Для вас"
                ? [...allDishes]
                : allDishes.filter((d) => (d.tags || []).some((t) => t.name.toLowerCase() === activeCategory.toLowerCase()));
            show();
        };

        const show = () => {
            const d = visibleDishes[0];
            const countEl = document.querySelector(".count-ingredients");
            const ingrEl = document.querySelector(".list-ingredients");
            const recEl = document.querySelector(".list-recipe");

            if (!d) {
                nameEl.textContent = "Блюда закончились";
                if (countEl) countEl.textContent = "Вы оценили все рецепты";
                if (ingrEl) ingrEl.innerHTML = "";
                if (recEl) recEl.innerHTML = "<li>Перейдите в «Лайки» или смените аккаунт в «Профиле»</li>";
                return;
            }

            nameEl.textContent = d.name;

            const imgEl = document.querySelector(".dish-image img");
            if (imgEl) {
                imgEl.src = d.images?.[0]?.image_url || "./image.jpg";
                imgEl.onerror = () => { imgEl.onerror = null; imgEl.src = "./image.jpg"; };
            }

            const tags = document.querySelectorAll(".special-info h2");
            if (tags.length >= 3) {
                tags[0].textContent = `${d.cooking_time} мин`;
                tags[1].textContent = DIFF[d.difficulty] || "Средняя сложность";
                tags[2].textContent = `${d.calories || 0} ккал`;
            }
            if (countEl) countEl.textContent = `Количество ингредиентов ${(d.ingredients || []).length}`;

            if (ingrEl) {
                ingrEl.innerHTML = (d.ingredients || [])
                    .map((i) => `<li><span>${i.name}</span> <strong>${i.quantity} ${i.unit}</strong></li>`).join("");
            }
            if (recEl) {
                recEl.innerHTML = (d.steps || [])
                    .map((s) => `<li>${s.description}</li>`).join("");
            }
        };

        const swipe = async (reaction) => {
            const d = visibleDishes.shift();
            if (!d) return;

            seenIds.add(d.id);
            sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seenIds)));

            allDishes = allDishes.filter((item) => item.id !== d.id);
            show();

            if (reaction === "like" || reaction === "favorite") {
                const favs = JSON.parse(localStorage.getItem(favKey) || "[]");
                if (!favs.some((item) => item.id === d.id)) {
                    favs.push(d);
                    localStorage.setItem(favKey, JSON.stringify(favs));
                }
            }

            await req("/feed/swipe", "POST", { user_id: userId, dish_id: d.id, reaction });
            if (!allDishes.length) {
                allDishes = ((await req(`/feed/?user_id=${userId}`)).data || [])
                    .filter((item) => !seenIds.has(item.id));
                applyFilter();
            }
        };

        document.querySelectorAll(".upper-block .category-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                activeCategory = btn.textContent.trim();
                applyFilter();
            });
        });

        document.querySelector(".not-like-button")?.addEventListener("click", () => swipe("dislike"));
        document.querySelector(".favorite-button")?.addEventListener("click", () => swipe("favorite"));
        document.querySelector(".like-button")?.addEventListener("click", () => swipe("like"));
        show();
    }
    // 3. Страница «Лайки» (favorites.html)
    const grid = document.querySelector(".dishes-grid");
    if (grid) {
        let favs = JSON.parse(localStorage.getItem(favKey) || "[]");
        let activeCat = "Все";
        const emptyMsg = document.querySelector(".empty-message");

        const openDishModal = (d) => {
            const backdrop = document.querySelector(".dish-modal-backdrop");
            if (!backdrop) return;
            const img = backdrop.querySelector(".modal-dish-image img");
            if (img) {
                img.src = d.images?.[0]?.image_url || "./image.jpg";
                img.onerror = () => { img.onerror = null; img.src = "./image.jpg"; };
            }
            const title = backdrop.querySelector(".modal-dish-title");
            if (title) title.textContent = d.name;

            const ingr = backdrop.querySelector(".modal-list-ingredients");
            if (ingr) {
                ingr.innerHTML = (d.ingredients || [])
                    .map((i) => `<li><span>${i.name}</span><span>${i.quantity} ${i.unit}</span></li>`).join("");
            }
            const rec = backdrop.querySelector(".modal-list-recipe");
            if (rec) {
                rec.innerHTML = (d.steps || []).map((s) => `<li>${s.description}</li>`).join("");
            }
            backdrop.hidden = false;
            document.body.classList.add("modal-open");
        };

        const renderFavs = () => {
            const list = activeCat === "Все"
                ? favs
                : favs.filter((d) => (d.tags || []).some((t) => t.name.toLowerCase() === activeCat.toLowerCase()));

            grid.innerHTML = "";
            if (emptyMsg) emptyMsg.hidden = list.length > 0;

            list.forEach((d) => {
                const card = document.createElement("article");
                card.className = "dish-card";
                card.innerHTML = `
                    <div class="dish-thumb">
                        <img src="${d.images?.[0]?.image_url || "./image.jpg"}" onerror="this.src='./image.jpg'">
                        <button class="fav-heart-btn is-liked" type="button">
                            <svg class="heart-icon" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                        </button>
                    </div>
                    <h2 class="dish-title">${d.name}</h2>
                `;

                card.addEventListener("click", (e) => {
                    if (e.target.closest(".fav-heart-btn")) return;
                    openDishModal(d);
                });

                card.querySelector(".fav-heart-btn").addEventListener("click", async (e) => {
                    e.stopPropagation();
                    favs = favs.filter((item) => item.id !== d.id);
                    localStorage.setItem(favKey, JSON.stringify(favs));
                    await req("/feed/swipe", "POST", { user_id: userId, dish_id: d.id, reaction: "dislike" });
                    renderFavs();
                });

                grid.appendChild(card);
            });
        };

        document.querySelectorAll(".category-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
                activeCat = chip.textContent.trim();
                renderFavs();
            });
        });

        renderFavs();
        setTimeout(renderFavs, 50);
    }

    // 4. Страница «Профиль» (profile.html)
    const profContainer = document.querySelector(".profile-container");
    if (profContainer) {
        const emailVal = document.querySelector(".info-row .info-value");
        if (emailVal) emailVal.textContent = localStorage.getItem("user_email") || `Гость #${userId}`;

        const switchBtn = document.createElement("button");
        switchBtn.type = "button";
        switchBtn.className = "edit-pill-btn";
        switchBtn.style.cssText = "width: 100%; padding: 12px; margin-top: 8px;";
        switchBtn.textContent = localStorage.getItem("user_email") ? "Выйти из аккаунта" : "Войти / Зарегистрироваться";
        switchBtn.addEventListener("click", () => {
            localStorage.removeItem("token");
            localStorage.removeItem("sid");
            localStorage.removeItem("user_email");
            sessionStorage.clear();
            location.href = "./login.html";
        });
        profContainer.appendChild(switchBtn);
    }
});