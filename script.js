const API_KEY = "519c95bde920cf3f12c364b639bbf93d";
const BASE_URL = "https://api.themoviedb.org/3";
const IMG_URL = "https://image.tmdb.org/t/p/w500";
const BG_URL = "https://image.tmdb.org/t/p/original";

const movieGrid = document.getElementById("movieGrid");
const searchInput = document.getElementById("searchInput");
const heroSection = document.getElementById("heroSection");
const movieModal = document.getElementById("movieModal");
const modalBody = document.getElementById("modalBody");
const genreBtns = document.querySelectorAll(".genre-btn");
const loadMoreBtn = document.getElementById("loadMoreBtn");

let currentMovies = [];
let watchlist = JSON.parse(localStorage.getItem("watchlist")) || [];
let currentPage = 1;
let currentEndpoint = "/movie/popular";
let hoverTimer;
const trailerCache = {};

// Mobil qurilmani aniqlash uchun yordamchi funksiya
const isMobile = () => window.innerWidth <= 768;

async function fetchMovies(endpoint = "/movie/popular", isLoadMore = false) {
    if (!isLoadMore) {
        showSkeleton();
        currentPage = 1;
        movieGrid.innerHTML = "";
    }
    currentEndpoint = endpoint;

    try {
        const urlSeparator = endpoint.includes("?") ? "&" : "?";
        const response = await fetch(
            `${BASE_URL}${endpoint}${urlSeparator}api_key=${API_KEY}&page=${currentPage}`,
        );
        const data = await response.json();
        const movies = data.results;
        renderMovies(movies, isLoadMore);
        if (currentPage === 1 && movies.length > 0) updateHero(movies[0]);
    } catch (error) {
        console.error("Error fetching movies:", error);
    }
}

function renderMovies(movies, append = false) {
    if (!append) movieGrid.innerHTML = "";
    movies.forEach((movie) => {
        const card = document.createElement("div");
        card.className = "movie-card";
        card.dataset.id = movie.id;
        const isSaved = isInWatchlist(movie.id);
        card.innerHTML = `
            <img src="${movie.poster_path ? IMG_URL + movie.poster_path : "https://via.placeholder.com/300x450"}" alt="${movie.title}">
            <div class="card-overlay">
                <div class="card-top-actions">
                    <button class="watchlist-card-btn ${isSaved ? "active" : ""}" onclick="event.stopPropagation(); handleWatchlistToggle(this, ${movie.id})">
                        <i class="${isSaved ? "fas" : "far"} fa-bookmark"></i>
                    </button>
                </div>
                <h4>${movie.title}</h4>
                <p class="rating"><i class="fas fa-star"></i> ${movie.vote_average}</p>
                <button class="btn-main" onclick="openDetails(${movie.id})">Details</button>
            </div>
        `;
        movieGrid.appendChild(card);
    });
}

function updateHero(movie) {
    heroSection.style.backgroundImage = `url(${BG_URL + movie.backdrop_path})`;
    heroSection.innerHTML = `
        <div class="hero-content">
            <h1>${movie.title}</h1>
            <div class="hero-info">
                <span>${movie.release_date.split("-")[0]}</span>
                <span class="rating"><i class="fas fa-star"></i> ${movie.vote_average}</span>
                <span>Action / Sci-Fi</span>
            </div>
            <p>${movie.overview.substring(0, 150)}...</p>
            <div style="margin-top: 2rem; display: flex; gap: 1rem;">
                <button class="btn-main"><i class="fas fa-play"></i> Watch Now</button>
                <button class="btn-main" style="background: rgba(255,255,255,0.2)" onclick="toggleWatchlist(${movie.id})">
                    <i class="fas fa-plus"></i> Watchlist
                </button>
            </div>
        </div>
    `;
}

async function openDetails(movieId) {
    const [movieRes, videoRes] = await Promise.all([
        fetch(`${BASE_URL}/movie/${movieId}?api_key=${API_KEY}`),
        fetch(`${BASE_URL}/movie/${movieId}/videos?api_key=${API_KEY}`),
    ]);

    const movie = await movieRes.json();
    const videoData = await videoRes.json();

    // Mobil qurilmalarda autoplay ba'zan bloklanishi mumkin,
    // shuning uchun ovozsiz autoplay qilish yoki foydalanuvchi bosishini kutish kerak.
    // Find YouTube Trailer
    const trailer = videoData.results.find(
        (v) => v.type === "Trailer" && v.site === "YouTube",
    );
    const autoplay = isMobile() ? "0" : "1"; // Mobilda avtomatik ijroni o'chirib qo'yish yaxshiroq
    const videoHTML = trailer
        ? `<div class="video-container">
             <iframe src="https://www.youtube.com/embed/${trailer.key}?autoplay=${autoplay}&rel=0" allowfullscreen></iframe>
           </div>`
        : `<img src="${IMG_URL + movie.poster_path}" alt="${movie.title}" style="width: 100%; border-radius: 10px;">`;

    modalBody.innerHTML = `
        <div class="modal-media">
            ${videoHTML}
        </div>
        <div class="details-text">
            <h2>${movie.title}</h2>
            <p style="color: var(--accent-color); margin-bottom: 1rem;">${movie.genres.map((g) => g.name).join(", ")}</p>
            <p style="font-size: 0.9rem; opacity: 0.8;">${movie.overview}</p>
            <div style="margin-top: 2rem;">
                <p><strong>Release Date:</strong> ${movie.release_date}</p>
                <p><strong>Rating:</strong> ${movie.vote_average}/10</p>
            </div>
            <button class="btn-main" style="margin-top: 2rem;" onclick="toggleWatchlist(${movie.id})">
                ${isInWatchlist(movie.id) ? "Remove from Watchlist" : "Add to Watchlist"}
            </button>
        </div>
    `;
    movieModal.style.display = "flex";
}

loadMoreBtn.onclick = () => {
    currentPage++;
    fetchMovies(currentEndpoint, true);
};

function showSkeleton() {
    movieGrid.innerHTML = Array(10)
        .fill(0)
        .map(
            () => `
        <div class="movie-card skeleton" style="height: 300px;"></div>
    `,
        )
        .join("");
}

// Search functionality
searchInput.addEventListener("input", (e) => {
    const term = e.target.value;
    if (term.length > 2) {
        fetchMovies(`/search/movie?query=${term}`);
    } else if (term.length === 0) {
        fetchMovies();
    }
});

// Category filtering
genreBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        genreBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const genreId = btn.dataset.id;
        if (genreId === "all") {
            fetchMovies();
        } else {
            fetch(
                `${BASE_URL}/discover/movie?api_key=${API_KEY}&with_genres=${genreId}`,
            )
                .then((res) => res.json())
                .then((data) => renderMovies(data.results));
        }
    });
});

// Watchlist Logic
function handleWatchlistToggle(btn, id) {
    toggleWatchlist(id);
    const icon = btn.querySelector("i");
    if (isInWatchlist(id)) {
        btn.classList.add("active");
        icon.classList.replace("far", "fas");
    } else {
        btn.classList.remove("active");
        icon.classList.replace("fas", "far");
    }
}

function toggleWatchlist(id) {
    const index = watchlist.indexOf(id);
    if (index === -1) {
        watchlist.push(id);
        alert("Added to Watchlist");
    } else {
        watchlist.splice(index, 1);
        alert("Removed from Watchlist");
    }
    localStorage.setItem("watchlist", JSON.stringify(watchlist));
    renderWatchlist();
}

function isInWatchlist(id) {
    return watchlist.includes(id);
}

// Sidebar & Modal Controls
document.querySelector(".close-modal").onclick = () =>
    (movieModal.style.display = "none");
window.onclick = (e) => {
    if (e.target == movieModal) movieModal.style.display = "none";
};

const openWatchlist = document.getElementById("openWatchlist");
const watchlistSidebar = document.getElementById("watchlistSidebar");
const overlay = document.getElementById("overlay");
const closeSidebar = document.querySelector(".close-sidebar");

openWatchlist.onclick = () => {
    watchlistSidebar.classList.add("active");
    overlay.classList.add("active");
    renderWatchlist();
};

closeSidebar.onclick = overlay.onclick = () => {
    watchlistSidebar.classList.remove("active");
    overlay.classList.remove("active");
};

async function renderWatchlist() {
    const container = document.getElementById("watchlistItems");
    container.innerHTML = "";
    if (watchlist.length === 0) {
        container.innerHTML =
            '<p style="text-align:center; margin-top: 2rem;">Your watchlist is empty.</p>';
        return;
    }

    for (let id of watchlist) {
        const res = await fetch(`${BASE_URL}/movie/${id}?api_key=${API_KEY}`);
        const movie = await res.json();
        const item = document.createElement("div");
        item.style =
            "display: flex; gap: 1rem; margin-bottom: 1rem; align-items: center;";
        item.innerHTML = `
            <img src="${IMG_URL + movie.poster_path}" width="60" style="border-radius: 5px;">
            <div><h5>${movie.title}</h5><small onclick="toggleWatchlist(${movie.id}); renderWatchlist();" style="color: var(--accent-color); cursor:pointer;">Remove</small></div>
        `;
        container.appendChild(item);
    }
}

// Hover video preview logikasi
movieGrid.addEventListener("mouseover", (e) => {
    // Mobil qurilmalarda hover preview kerak emas (trafik va batareya uchun)
    if (isMobile()) return;

    const card = e.target.closest(".movie-card");
    if (!card) return;

    const movieId = card.dataset.id;
    clearTimeout(hoverTimer);

    hoverTimer = setTimeout(() => {
        loadHoverVideo(card, movieId);
    }, 600); // 0.6 soniya turgandagina video yuklanadi
});

movieGrid.addEventListener("mouseout", (e) => {
    const card = e.target.closest(".movie-card");
    if (!card) return;
    clearTimeout(hoverTimer);
    const video = card.querySelector(".hover-video-container");
    if (video) video.remove();
});

async function loadHoverVideo(card, movieId) {
    if (card.querySelector(".hover-video-container")) return;

    let trailerKey = trailerCache[movieId];
    if (!trailerKey) {
        const res = await fetch(
            `${BASE_URL}/movie/${movieId}/videos?api_key=${API_KEY}`,
        );
        const data = await res.json();
        const trailer = data.results.find(
            (v) => v.type === "Trailer" && v.site === "YouTube",
        );
        if (trailer) {
            trailerKey = trailer.key;
            trailerCache[movieId] = trailerKey;
        }
    }

    if (trailerKey) {
        const videoDiv = document.createElement("div");
        videoDiv.className = "hover-video-container";
        videoDiv.innerHTML = `<iframe src="https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailerKey}&rel=0" frameborder="0"></iframe>`;
        card.appendChild(videoDiv);
    }
}

fetchMovies();
