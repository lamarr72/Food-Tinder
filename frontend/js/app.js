import { api } from "./api.js";
import { authState, initAuth, saveToken, logoutToGuest } from "./auth.js";
import { FeedController } from "./feed.js";

const toastEl = document.getElementById("toast");
let toastTimer = null;
export function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2600);
}

// Закрытие модальных окон
document.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", () => {
        document.getElementById(el.dataset.close)?.classList.add("hidden");
    });
});

// Обновление шапки пользователя
function updateUserUI() {
    const badge = document.getElementById("user-badge");
    const openAuthBtn = document.getElementById("open-auth-btn");
    const logoutBtn = document.getElementById("logout-btn");

    if (authState.isGuest) {
        badge.textContent = `Гость #${authState.userId}`;
        badge.className = "badge badge-guest";
        openAuthBtn.classList.remove("hidden");
        logoutBtn.classList.add("hidden");
    } else {
        badge.textContent = authState.email || `Профиль #${authState.userId}`;
        badge.className = "badge badge-user";
        openAuthBtn.classList.add("hidden");
        logoutBtn.classList.remove("hidden");
    }
}

// Инициализация ленты
const feed = new FeedController({
    stackEl: document.getElementById("card-stack"),
    onOpenRecipe: openRecipeModal,
    onNotify: showToast,
});

// Переключение между 4 вкладками
document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        const targetId = btn.dataset.target;
        document.querySelectorAll(".view-section").forEach((sec) => sec.classList.add("hidden"));
        document.getElementById(targetId).classList.remove("hidden");
    });
});

// Кнопки свайпов и горячие клавиши для ПК
document.getElementById("btn-dislike").addEventListener("click", () => feed.triggerSwipe("dislike"));
document.getElementById("btn-like").addEventListener("click", () => feed.triggerSwipe("like"));
document.getElementById("btn-favorite").addEventListener("click", () => feed.triggerSwipe("favorite"));
document.getElementById("btn-info").addEventListener("click", () => {
    const dish = feed.getCurrentDish();
    if (dish) openRecipeModal(dish);
});

document.addEventListener("keydown", (e) => {
    const feedVisible = !document.getElementById("view-feed").classList.contains("hidden");
    const anyModalOpen = Array.from(document.querySelectorAll(".modal")).some((m) => !m.classList.contains("hidden"));
    if (!feedVisible || anyModalOpen) return;

    if (e.key === "ArrowLeft") feed.triggerSwipe("dislike");
    if (e.key === "ArrowRight") feed.triggerSwipe("like");
    if (e.key === "ArrowUp") feed.triggerSwipe("favorite");
    if (e.key === " ") {
        e.preventDefault();
        const dish = feed.getCurrentDish();
        if (dish) openRecipeModal(dish);
    }
});

// Детальный рецепт
export function openRecipeModal(dish) {
    const imgUrl = dish.images?.[0]?.image_url || "";
    const ingrHtml = (dish.ingredients || [])
        .map((i) => `<li><span>${i.name}</span><strong>${i.quantity} ${i.unit}</strong></li>`)
        .join("");
    const stepsHtml = (dish.steps || [])
        .map((s) => `<div class="step-item"><div class="step-num">${s.step_number}</div><div>${s.description}</div></div>`)
        .join("");

    document.getElementById("recipe-detail-body").innerHTML = `
        ${imgUrl ? `<img src="${imgUrl}" class="recipe-hero" onerror="this.style.display='none'">` : ""}
        <h2 style="font-size: 1.35rem; margin-bottom: 6px;">${dish.name}</h2>
        <p class="muted-hint">${dish.description || "Описание отсутствует."}</p>
        <div class="kbju-grid">
            <div><strong>${dish.calories || 0}</strong><div class="sum-lbl">Ккал</div></div>
            <div><strong>${dish.proteins || 0}г</strong><div class="sum-lbl">Белки</div></div>
            <div><strong>${dish.fats || 0}г</strong><div class="sum-lbl">Жиры</div></div>
            <div><strong>${dish.carbs || 0}г</strong><div class="sum-lbl">Углев.</div></div>
        </div>
        <p class="muted-hint">⏱ ${dish.cooking_time} мин • Сложность: ${dish.difficulty}/5 ${dish.equipment ? `• Инвентарь: ${dish.equipment}` : ""}</p>
        <h4 style="margin: 12px 0 8px;">Ингредиенты</h4>
        <ul class="ingr-list">${ingrHtml || "<li>Не указаны</li>"}</ul>
        <h4 style="margin: 12px 0 8px;">Приготовление</h4>
        <div>${stepsHtml || "<p class='muted-hint'>Шаги не указаны.</p>"}</div>
    `;

    document.getElementById("recipe-modal").classList.remove("hidden");
}

// Авторизация / Регистрация
let authMode = "login";
document.getElementById("open-auth-btn").addEventListener("click", () => {
    document.getElementById("auth-error").classList.add("hidden");
    document.getElementById("auth-modal").classList.remove("hidden");
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        authMode = btn.dataset.tab;
        document.getElementById("auth-hint").textContent =
            authMode === "login"
                ? "Войдите в свой аккаунт, чтобы загрузить ваши вкусы."
                : "Привяжите email к текущей сессии — все ваши лайки сохранятся!";
        document.getElementById("auth-submit-btn").textContent =
            authMode === "login" ? "Войти" : "Зарегистрироваться";
    });
});

document.getElementById("auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = document.getElementById("auth-error");
    errBox.classList.add("hidden");

    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;

    try {
        const res =
            authMode === "login"
                ? await api.loginUser(email, password)
                : await api.registerUser(localStorage.getItem("session_id"), email, password);

        saveToken(res.access_token, email);
        updateUserUI();
        document.getElementById("auth-modal").classList.add("hidden");
        showToast(authMode === "login" ? "Добро пожаловать!" : "Регистрация завершена!");
        await feed.loadFeed();
    } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove("hidden");
    }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
    await logoutToGuest();
    updateUserUI();
    showToast("Вы перешли в гостевой режим");
    await feed.loadFeed();
});

// Старт приложения
(async function bootstrap() {
    try {
        await initAuth();
        updateUserUI();
        await feed.loadFeed();
    } catch (err) {
        showToast("Ошибка запуска: " + err.message);
    }
})();