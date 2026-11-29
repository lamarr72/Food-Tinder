import { api } from "./api.js";
import { authState } from "./auth.js";

const FALLBACK_EMOJIS = ["🥗", "🍳", "🥩", "🍣", "🍲", "🥑", "🥞", "🍝"];

export class FeedController {
    constructor({ stackEl, onOpenRecipe, onNotify }) {
        this.stackEl = stackEl;
        this.onOpenRecipe = onOpenRecipe;
        this.onNotify = onNotify;
        this.dishes = [];
        this.swipeCounter = 0;
        this.isAnimating = false;
    }

    async loadFeed() {
        this.stackEl.innerHTML = `<div class="state-message"><div class="spinner"></div><p>Подбираем рецепты...</p></div>`;
        try {
            const res = await api.getFeed(authState.userId);
            this.dishes = res.data || [];
            this.renderStack();
        } catch (err) {
            this.renderMessage("Ошибка загрузки ленты: " + err.message, true);
        }
    }

    getCurrentDish() {
        return this.dishes[0] || null;
    }

    renderMessage(text, showReload = false) {
        this.stackEl.innerHTML = `
            <div class="state-message">
                <div style="font-size: 3rem;">🍽️</div>
                <p>${text}</p>
                ${showReload ? `<button class="btn-primary btn-sm" id="reload-feed-btn">Обновить ленту</button>` : ""}
            </div>
        `;
        document.getElementById("reload-feed-btn")?.addEventListener("click", () => this.loadFeed());
    }

    renderStack() {
        if (!this.dishes.length) {
            this.renderMessage("Вы просмотрели все доступные рецепты на сегодня!", true);
            return;
        }
        this.stackEl.innerHTML = "";
        const visible = this.dishes.slice(0, 2).reverse();
        visible.forEach((dish, idx) => {
            const isTop = idx === visible.length - 1;
            this.stackEl.appendChild(this.createCard(dish, isTop));
        });
    }

    createCard(dish, isTop) {
        const card = document.createElement("div");
        card.className = "dish-card";
        if (!isTop) {
            card.style.transform = "scale(0.96) translateY(10px)";
            card.style.opacity = "0.85";
        }

        const emoji = FALLBACK_EMOJIS[dish.id % FALLBACK_EMOJIS.length];
        const imageUrl = dish.images?.[0]?.image_url || "";
        const tagsHtml = (dish.tags || []).map((t) => `<span class="tag-pill">${t.name}</span>`).join("");

        card.innerHTML = `
            <div class="card-image-wrap">
                <div class="card-fallback-emoji">${emoji}</div>
                ${imageUrl ? `<img src="${imageUrl}" alt="${dish.name}" onerror="this.style.display='none'">` : ""}
                <div class="card-gradient"></div>
                <div class="stamp stamp-like">ЛАЙК</div>
                <div class="stamp stamp-dislike">НЕТ</div>
                <div class="stamp stamp-fav">ИЗБРАННОЕ</div>
                <div class="card-overlay-info">
                    <div class="card-title-row">
                        <h2 class="card-title">${dish.name}</h2>
                        ${dish.price ? `<span class="card-price">~${dish.price} ₽</span>` : ""}
                    </div>
                    <div class="card-meta">
                        <span>⏱ ${dish.cooking_time} мин</span>
                        <span>🔥 ${dish.calories || 0} ккал</span>
                        <span>⭐ ${dish.rating || "5.0"}</span>
                    </div>
                    <div class="card-tags">${tagsHtml}</div>
                </div>
            </div>
        `;

        if (isTop) this.attachDrag(card, dish);
        return card;
    }

    attachDrag(card, dish) {
        let startX = 0, startY = 0, curX = 0, curY = 0, dragging = false, moved = false;
        const likeStamp = card.querySelector(".stamp-like");
        const dislikeStamp = card.querySelector(".stamp-dislike");
        const favStamp = card.querySelector(".stamp-fav");

        card.addEventListener("pointerdown", (e) => {
            if (this.isAnimating) return;
            dragging = true;
            moved = false;
            startX = e.clientX;
            startY = e.clientY;
            card.classList.add("dragging");
            card.setPointerCapture(e.pointerId);
        });

        card.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            curX = e.clientX - startX;
            curY = e.clientY - startY;
            if (Math.abs(curX) > 6 || Math.abs(curY) > 6) moved = true;

            card.style.transform = `translate(${curX}px, ${curY}px) rotate(${curX * 0.05}deg)`;
            likeStamp.style.opacity = curX > 20 ? Math.min(curX / 100, 1) : 0;
            dislikeStamp.style.opacity = curX < -20 ? Math.min(-curX / 100, 1) : 0;
            favStamp.style.opacity = curY < -40 && Math.abs(curX) < 60 ? Math.min(-curY / 100, 1) : 0;
        });

        card.addEventListener("pointerup", (e) => {
            if (!dragging) return;
            dragging = false;
            card.classList.remove("dragging");
            card.releasePointerCapture(e.pointerId);

            if (!moved) {
                this.onOpenRecipe(dish);
                return;
            }

            if (curX > 100) this.triggerSwipe("like");
            else if (curX < -100) this.triggerSwipe("dislike");
            else if (curY < -100 && Math.abs(curX) < 80) this.triggerSwipe("favorite");
            else {
                card.style.transform = "";
                likeStamp.style.opacity = 0;
                dislikeStamp.style.opacity = 0;
                favStamp.style.opacity = 0;
            }
        });
    }

    async triggerSwipe(reaction) {
        if (this.isAnimating || !this.dishes.length) return;
        const topCard = this.stackEl.querySelector(".dish-card:last-child");
        const dish = this.dishes[0];
        if (!topCard || !dish) return;

        this.isAnimating = true;
        if (reaction === "like") {
            topCard.querySelector(".stamp-like").style.opacity = 1;
            topCard.style.transform = "translate(140%, 40px) rotate(22deg)";
        } else if (reaction === "dislike") {
            topCard.querySelector(".stamp-dislike").style.opacity = 1;
            topCard.style.transform = "translate(-140%, 40px) rotate(-22deg)";
        } else {
            topCard.querySelector(".stamp-fav").style.opacity = 1;
            topCard.style.transform = "translate(0, -140%) scale(0.9)";
        }
        topCard.style.opacity = "0";

        api.sendSwipe(authState.userId, dish.id, reaction).catch((err) => {
            this.onNotify("Ошибка сохранения: " + err.message);
        });

        this.swipeCounter += 1;
        if (reaction === "favorite") this.onNotify("Добавлено в избранное ★");
        else if (this.swipeCounter % 5 === 0) this.onNotify("Вкусы обновлены! Подстраиваем ленту...");

        setTimeout(async () => {
            this.dishes.shift();
            this.isAnimating = false;
            if (!this.dishes.length) await this.loadFeed();
            else this.renderStack();
        }, 240);
    }
}