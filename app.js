
const TMDB_API_KEY = '99fe59320f701b99b9a268f53c0c03e8';
const TMDB_BASE    = 'https://api.themoviedb.org/3';
const TMDB_IMG     = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_BIG = 'https://image.tmdb.org/t/p/w1280';

/* Genres populaires avec leurs IDs TMDB */
const GENRES = [
  { id: 28,    name: '💥 Action'      },
  { id: 35,    name: '😂 Comédie'     },
  { id: 18,    name: '🎭 Drame'       },
  { id: 27,    name: '👻 Horreur'     },
  { id: 878,   name: '🚀 Science-Fi'  },
  { id: 10749, name: '💕 Romance'     },
  { id: 16,    name: '🎨 Animation'   },
  { id: 53,    name: '😰 Thriller'    },
];

/*  Clés localStorage  */
const LS_WATCHLIST = 'cinelog_watchlist';
const LS_SEEN      = 'cinelog_seen';

/*  État global  */
let currentMovie  = null;  
let selectedStars = 0;   

/*  Références DOM  */
const searchInput    = document.getElementById('searchInput');
const searchBtn      = document.getElementById('searchBtn');
const moviesGrid     = document.getElementById('moviesGrid');
const watchlistGrid  = document.getElementById('watchlistGrid');
const seenGrid       = document.getElementById('seenGrid');
const loaderEl       = document.getElementById('loader');
const errorBoxEl     = document.getElementById('errorBox');
const resultsHeader  = document.getElementById('resultsHeader');
const genrePillsEl   = document.getElementById('genrePills');
const emptyWatchlist = document.getElementById('emptyWatchlist');
const emptySeen      = document.getElementById('emptySeen');

/* Modal */
const modalOverlay   = document.getElementById('modalOverlay');
const modalClose     = document.getElementById('modalClose');
const modalBackdrop  = document.getElementById('modalBackdrop');
const modalPoster    = document.getElementById('modalPoster');
const modalMeta      = document.getElementById('modalMeta');
const modalTitle     = document.getElementById('modalTitle');
const modalOverview  = document.getElementById('modalOverview');
const ratingSection  = document.getElementById('ratingSection');
const starsRow       = document.getElementById('starsRow');
const reviewInput    = document.getElementById('reviewInput');
const btnSaveReview  = document.getElementById('btnSaveReview');
const reviewDisplay  = document.getElementById('reviewDisplay');
const modalActions   = document.getElementById('modalActions');


const badgeWatchlist = document.getElementById('badgeWatchlist');
const badgeSeen      = document.getElementById('badgeSeen');


function getWatchlist() {
  return JSON.parse(localStorage.getItem(LS_WATCHLIST) || '[]');
}


function getSeen() {
  return JSON.parse(localStorage.getItem(LS_SEEN) || '[]');
}

function saveWatchlist(list) {
  localStorage.setItem(LS_WATCHLIST, JSON.stringify(list));
  updateBadges();
}


function saveSeen(list) {
  localStorage.setItem(LS_SEEN, JSON.stringify(list));
  updateBadges();
}


function isInWatchlist(id) { return getWatchlist().some(m => m.id === id); }
function isInSeen(id)      { return getSeen().some(m => m.id === id); }


function getSeenData(id) {
  return getSeen().find(m => m.id === id) || null;
}


function updateBadges() {
  badgeWatchlist.textContent = getWatchlist().length;
  badgeSeen.textContent      = getSeen().length;
}



/**
 * Fonction générique pour appeler l'API TMDB.
 * Gère la vérification de la clé et les erreurs réseau.
 * @param {string} endpoint - Chemin de l'API (sans la base URL)
 * @returns {Promise<Object>} - Données JSON
 */
async function tmdbFetch(endpoint) {
  if (TMDB_API_KEY === 'VOTRE_CLE_TMDB_ICI') {
    throw new Error('⚠️ Remplacez VOTRE_CLE_TMDB_ICI dans app.js par votre clé API TMDB.');
  }

  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${TMDB_BASE}${endpoint}${separator}api_key=${TMDB_API_KEY}&language=fr-FR`;

  const response = await fetch(url);

  if (!response.ok) {
    if (response.status === 401) throw new Error('Clé API invalide. Vérifiez votre clé TMDB.');
    if (response.status === 404) throw new Error('Ressource introuvable.');
    throw new Error(`Erreur serveur : ${response.status}`);
  }

  return response.json();
}

/**
 * Recherche des films par titre.
 * @param {string} query - Terme de recherche
 */
async function searchMovies(query) {
  showLoader(true);
  clearError();
  moviesGrid.innerHTML = '';
  resultsHeader.textContent = '';

  try {
    const data = await tmdbFetch(`/search/movie?query=${encodeURIComponent(query)}`);

    if (data.results.length === 0) {
      showError(`Aucun résultat pour "${query}". Essayez un autre titre.`);
      return;
    }

    resultsHeader.textContent =
      `${data.total_results} résultat${data.total_results > 1 ? 's' : ''} pour "${query}"`;

    renderMoviesGrid(data.results, moviesGrid);

  } catch (err) {
    showError(err.message.includes('Failed to fetch')
      ? 'Connexion impossible. Vérifiez votre réseau.'
      : err.message);
  } finally {
    showLoader(false);
  }
}

/**
 * Charge les films populaires par genre.
 * @param {number} genreId - ID TMDB du genre
 * @param {string} genreName - Nom à afficher
 */
async function loadByGenre(genreId, genreName) {
  showLoader(true);
  clearError();
  moviesGrid.innerHTML = '';
  resultsHeader.textContent = '';
  searchInput.value = '';

  try {
    const data = await tmdbFetch(
      `/discover/movie?with_genres=${genreId}&sort_by=popularity.desc`
    );

    resultsHeader.textContent = `Films populaires — ${genreName}`;
    renderMoviesGrid(data.results, moviesGrid);

  } catch (err) {
    showError(err.message);
  } finally {
    showLoader(false);
  }
}

/**
 * Charge les détails complets d'un film pour la modal.
 * @param {number} movieId - ID TMDB du film
 */
async function loadMovieDetails(movieId) {
  try {
    const data = await tmdbFetch(`/movie/${movieId}`);
    openModal(data);
  } catch (err) {
    showToast('Impossible de charger les détails.');
  }
}




/**
 * Génère les cartes de films dans une grille.
 * @param {Array}   movies  - Tableau de films TMDB
 * @param {Element} gridEl  - Élément DOM de la grille cible
 * @param {boolean} fromStorage - true si les films viennent du localStorage
 */
function renderMoviesGrid(movies, gridEl, fromStorage = false) {
  gridEl.innerHTML = '';

  movies.forEach((movie, index) => {
    const card = createMovieCard(movie, index, fromStorage);
    gridEl.appendChild(card);
  });
}

/**
 * Crée un élément DOM "carte de film".
 * @param {Object}  movie 
 * @param {number}  index   
 * @param {boolean} fromStorage 
 * @returns {HTMLElement}
 */
function createMovieCard(movie, index, fromStorage) {
  const card = document.createElement('div');
  card.className = 'movie-card';
  card.style.animationDelay = `${index * 0.04}s`;

  /* Poster */
  const posterWrap = document.createElement('div');
  posterWrap.className = 'card-poster-wrap';

  if (movie.poster_path) {
    const img = document.createElement('img');
    img.className = 'card-poster';
    img.src = `${TMDB_IMG}${movie.poster_path}`;
    img.alt = movie.title;
    img.loading = 'lazy';
    posterWrap.appendChild(img);
  } else {
    posterWrap.innerHTML = `
      <div class="card-no-poster">
        <span>🎬</span>
        <p>Pas d'affiche</p>
      </div>`;
  }

  /* Note TMDB */
  if (movie.vote_average && movie.vote_average > 0) {
    const rating = document.createElement('div');
    rating.className = 'card-rating';
    rating.innerHTML = `⭐ ${movie.vote_average.toFixed(1)}`;
    posterWrap.appendChild(rating);
  }

  /* Badge statut */
  const inWL   = isInWatchlist(movie.id);
  const inSeen = isInSeen(movie.id);

  if (inWL && !inSeen) {
    const badge = document.createElement('div');
    badge.className = 'card-status watchlist';
    badge.textContent = '📋 Liste';
    posterWrap.appendChild(badge);
  } else if (inSeen) {
    const badge = document.createElement('div');
    badge.className = 'card-status seen';
    badge.textContent = '✓ Vu';
    posterWrap.appendChild(badge);

    /* Étoiles utilisateur */
    const seenData = getSeenData(movie.id);
    if (seenData && seenData.userRating > 0) {
      const stars = document.createElement('div');
      stars.className = 'card-user-rating';
      stars.textContent = '⭐'.repeat(seenData.userRating);
      posterWrap.appendChild(stars);
    }
  }

  /* Corps de la carte */
  const body = document.createElement('div');
  body.className = 'card-body';

  const year = movie.release_date
    ? new Date(movie.release_date).getFullYear()
    : '—';

  body.innerHTML = `
    <div class="card-title">${movie.title}</div>
    <div class="card-year">${year}</div>
  `;

  card.appendChild(posterWrap);
  card.appendChild(body);

  /* Clic → ouvrir modal */
  card.addEventListener('click', () => loadMovieDetails(movie.id));

  return card;
}

/* ============================================================
   MODAL
   ============================================================ */

/**
 * Ouvre la modal avec les détails complets d'un film.
 * @param {Object} movie - Données complètes du film (TMDB)
 */
function openModal(movie) {
  currentMovie  = movie;
  selectedStars = 0;

  /* Backdrop flou */
  if (movie.backdrop_path) {
    modalBackdrop.style.backgroundImage =
      `url(${TMDB_IMG_BIG}${movie.backdrop_path})`;
  } else {
    modalBackdrop.style.backgroundImage = 'none';
  }

  /* Poster */
  if (movie.poster_path) {
    modalPoster.src = `${TMDB_IMG}${movie.poster_path}`;
    modalPoster.alt = movie.title;
  } else {
    modalPoster.src = '';
    modalPoster.alt = '';
  }

  /* Métadonnées */
  const year    = movie.release_date ? movie.release_date.slice(0, 4) : '—';
  const runtime = movie.runtime
    ? `${Math.floor(movie.runtime / 60)}h${String(movie.runtime % 60).padStart(2,'0')}`
    : null;

  modalMeta.innerHTML = `
    <span class="meta-pill">${year}</span>
    ${runtime ? `<span class="meta-pill">⏱ ${runtime}</span>` : ''}
    ${movie.vote_average > 0
      ? `<span class="meta-rating">⭐ ${movie.vote_average.toFixed(1)}/10
         <span style="color:var(--muted);font-weight:400">(${movie.vote_count.toLocaleString()} votes)</span>
         </span>`
      : ''}
    ${(movie.genres || []).slice(0, 3).map(g =>
      `<span class="meta-pill">${g.name}</span>`
    ).join('')}
  `;

  /* Titre & synopsis */
  modalTitle.textContent    = movie.title;
  modalOverview.textContent = movie.overview || 'Aucun synopsis disponible.';

  /* Section note / critique */
  const seenData = getSeenData(movie.id);
  buildRatingSection(seenData);

  /* Boutons d'action */
  buildModalActions(movie.id);

  /* Ouvrir */
  modalOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

/** Ferme la modal. */
function closeModal() {
  modalOverlay.classList.remove('open');
  document.body.style.overflow = '';
  currentMovie = null;
}

/**
 * Construit la section de notation (étoiles + critique).
 * Affiche le formulaire si le film est dans "seen", la critique
 * existante si elle existe, rien sinon.
 * @param {Object|null} seenData - Données utilisateur ou null
 */
function buildRatingSection(seenData) {
  if (!seenData) {
    ratingSection.style.display = 'none';
    reviewDisplay.style.display = 'none';
    return;
  }

  /* Construire les étoiles interactives */
  starsRow.innerHTML = '';
  selectedStars = seenData.userRating || 0;

  for (let i = 1; i <= 5; i++) {
    const btn = document.createElement('button');
    btn.className  = 'star-btn' + (i <= selectedStars ? ' active' : '');
    btn.textContent = '★';
    btn.dataset.value = i;

    btn.addEventListener('mouseenter', () => highlightStars(i));
    btn.addEventListener('mouseleave', () => highlightStars(selectedStars));
    btn.addEventListener('click', () => {
      selectedStars = i;
      highlightStars(i);
    });

    starsRow.appendChild(btn);
  }

  /* Pré-remplir la critique */
  reviewInput.value = seenData.review || '';

  ratingSection.style.display  = 'block';

  /* Afficher la critique existante si elle existe */
  if (seenData.userRating > 0 || seenData.review) {
    reviewDisplay.style.display = 'block';
    reviewDisplay.innerHTML = `
      <div class="review-stars">${'⭐'.repeat(seenData.userRating || 0)}</div>
      ${seenData.review
        ? `<p class="review-text">"${seenData.review}"</p>`
        : '<p class="review-text" style="color:var(--muted2)">Pas encore de critique.</p>'}
    `;
  } else {
    reviewDisplay.style.display = 'none';
  }
}

/**
 * Met en surbrillance les étoiles jusqu'à l'index donné.
 * @param {number} count - Nombre d'étoiles à activer
 */
function highlightStars(count) {
  starsRow.querySelectorAll('.star-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i < count);
  });
}

/**
 * Construit les boutons d'action de la modal (Watchlist / Vu / Supprimer).
 * @param {number} movieId
 */
function buildModalActions(movieId) {
  modalActions.innerHTML = '';

  const inWL   = isInWatchlist(movieId);
  const inSeen = isInSeen(movieId);

  /* ── Bouton Watchlist ── */
  const btnWL = document.createElement('button');
  btnWL.className  = `action-btn btn-watchlist${inWL ? ' active' : ''}`;
  btnWL.textContent = inWL ? '📋 Dans la watchlist' : '+ Watchlist';
  btnWL.addEventListener('click', () => toggleWatchlist(currentMovie));
  modalActions.appendChild(btnWL);

  /* ── Bouton Marquer comme vu ── */
  const btnSeen = document.createElement('button');
  btnSeen.className  = `action-btn btn-seen${inSeen ? ' active' : ''}`;
  btnSeen.textContent = inSeen ? '✓ Déjà vu' : 'Marquer comme vu';
  btnSeen.addEventListener('click', () => toggleSeen(currentMovie));
  modalActions.appendChild(btnSeen);

  /* ── Bouton Supprimer (visible si dans une des listes) ── */
  if (inWL || inSeen) {
    const btnRemove = document.createElement('button');
    btnRemove.className  = 'action-btn btn-remove';
    btnRemove.textContent = '🗑 Supprimer';
    btnRemove.addEventListener('click', () => removeFromAllLists(movieId));
    modalActions.appendChild(btnRemove);
  }
}

/* ============================================================
   ACTIONS UTILISATEUR
   ============================================================ */

/**
 * Ajoute ou retire un film de la watchlist.
 * Si le film est dans "seen", il est d'abord retiré de "seen".
 * @param {Object} movie - Données minimales du film
 */
function toggleWatchlist(movie) {
  let list = getWatchlist();

  if (isInWatchlist(movie.id)) {
    /* Retirer */
    list = list.filter(m => m.id !== movie.id);
    saveWatchlist(list);
    showToast(`"${movie.title}" retiré de la watchlist`);
  } else {
    /* Ajouter (retirer de seen si présent) */
    if (isInSeen(movie.id)) {
      saveSeen(getSeen().filter(m => m.id !== movie.id));
    }
    list.push(buildMovieRecord(movie));
    saveWatchlist(list);
    showToast(`"${movie.title}" ajouté à la watchlist 📋`);
  }

  /* Rafraîchir modal et listes */
  buildModalActions(movie.id);
  buildRatingSection(getSeenData(movie.id));
  refreshLists();
}

/**
 * Marque ou démarque un film comme "vu".
 * Si le film est dans la watchlist, il en est retiré.
 * @param {Object} movie - Données minimales du film
 */
function toggleSeen(movie) {
  let list = getSeen();

  if (isInSeen(movie.id)) {
    /* Retirer de seen */
    list = list.filter(m => m.id !== movie.id);
    saveSeen(list);
    showToast(`"${movie.title}" retiré des films vus`);
  } else {
    /* Ajouter à seen (retirer de watchlist si présent) */
    if (isInWatchlist(movie.id)) {
      saveWatchlist(getWatchlist().filter(m => m.id !== movie.id));
    }
    list.push(buildMovieRecord(movie, true));
    saveSeen(list);
    showToast(`"${movie.title}" marqué comme vu ✓`);
  }

  buildModalActions(movie.id);
  buildRatingSection(getSeenData(movie.id));
  refreshLists();
}

/**
 * Supprime un film de toutes les listes.
 * @param {number} movieId
 */
function removeFromAllLists(movieId) {
  saveWatchlist(getWatchlist().filter(m => m.id !== movieId));
  saveSeen(getSeen().filter(m => m.id !== movieId));
  showToast('Film supprimé de toutes les listes');
  buildModalActions(movieId);
  buildRatingSection(null);
  refreshLists();
}

/**
 * Sauvegarde la note et la critique d'un film vu.
 */
function saveReview() {
  if (!currentMovie || !isInSeen(currentMovie.id)) return;

  const list    = getSeen();
  const index   = list.findIndex(m => m.id === currentMovie.id);

  if (index === -1) return;

  list[index].userRating = selectedStars;
  list[index].review     = reviewInput.value.trim();
  saveSeen(list);

  showToast('Critique sauvegardée ⭐');
  buildRatingSection(list[index]);
  refreshLists();
}

/**
 * Construit un objet minimal à stocker dans localStorage.
 * On ne stocke que les champs nécessaires pour éviter
 * de remplir inutilement le storage.
 * @param {Object}  movie  - Données TMDB complètes
 * @param {boolean} seen   - true si film vu
 * @returns {Object}
 */
function buildMovieRecord(movie, seen = false) {
  return {
    id:           movie.id,
    title:        movie.title,
    poster_path:  movie.poster_path  || null,
    release_date: movie.release_date || '',
    vote_average: movie.vote_average || 0,
    overview:     movie.overview     || '',
    userRating:   seen ? (selectedStars || 0) : 0,
    review:       seen ? (reviewInput.value.trim() || '') : '',
    addedAt:      new Date().toISOString(),
  };
}

/* ============================================================
   RAFRAÎCHISSEMENT DES LISTES
   ============================================================ */

/** Re-render les pages Watchlist et Seen depuis localStorage. */
function refreshLists() {
  const wl   = getWatchlist();
  const seen = getSeen();

  /* Watchlist */
  if (wl.length === 0) {
    watchlistGrid.innerHTML  = '';
    emptyWatchlist.style.display = 'flex';
  } else {
    emptyWatchlist.style.display = 'none';
    renderMoviesGrid(wl, watchlistGrid, true);
  }

  /* Seen */
  if (seen.length === 0) {
    seenGrid.innerHTML     = '';
    emptySeen.style.display = 'flex';
  } else {
    emptySeen.style.display = 'none';
    renderMoviesGrid(seen, seenGrid, true);
  }
}

/* ============================================================
   UI HELPERS
   ============================================================ */

function showLoader(on) {
  loaderEl.classList.toggle('visible', on);
  searchBtn.disabled = on;
}

function showError(msg) {
  errorBoxEl.textContent = msg;
  errorBoxEl.classList.add('visible');
}

function clearError() {
  errorBoxEl.textContent = '';
  errorBoxEl.classList.remove('visible');
}

let toastTimer;
/**
 * Affiche une notification temporaire en bas de l'écran.
 * @param {string} message
 */
function showToast(message) {
  let toast = document.getElementById('toast');

  /* Créer le toast DOM une seule fois */
  if (!toast) {
    toast = document.createElement('div');
    toast.id        = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

/* ============================================================
   NAVIGATION PAR ONGLETS
   ============================================================ */

/**
 * Active l'onglet et la page correspondante.
 * @param {string} tabId - 'search' | 'watchlist' | 'seen'
 */
function switchTab(tabId) {
  /* Onglets */
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });

  /* Pages */
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === `page-${tabId}`);
  });

  /* Rafraîchir les listes au changement d'onglet */
  if (tabId === 'watchlist' || tabId === 'seen') refreshLists();
}

/* ============================================================
   INITIALISATION
   ============================================================ */

/** Crée les pills de genres dans la section de recherche. */
function buildGenrePills() {
  GENRES.forEach(genre => {
    const pill = document.createElement('button');
    pill.className   = 'genre-pill';
    pill.textContent = genre.name;
    pill.addEventListener('click', () => loadByGenre(genre.id, genre.name));
    genrePillsEl.appendChild(pill);
  });
}

/** Charge les films populaires au démarrage. */
async function loadPopular() {
  showLoader(true);
  try {
    const data = await tmdbFetch('/movie/popular');
    resultsHeader.textContent = 'Films populaires du moment';
    renderMoviesGrid(data.results, moviesGrid);
  } catch (err) {
    showError(err.message);
  } finally {
    showLoader(false);
  }
}

/* ============================================================
   ÉVÉNEMENTS
   ================ ============================================ */

/* Recherche */
searchBtn.addEventListener('click', () => {
  const q = searchInput.value.trim();
  if (q) searchMovies(q);
});

searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const q = searchInput.value.trim();
    if (q) searchMovies(q);
  }
});

/* Navigation */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

/* Modal */
modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

/* Sauvegarder critique */
btnSaveReview.addEventListener('click', saveReview);

/* ── Démarrage ─────────────────────────────────────────────── */
buildGenrePills();
updateBadges();
refreshLists();

/* Charger populaires OU dernière recherche */
const lastSearch = sessionStorage.getItem('cinelog_last_search');
if (lastSearch) {
  searchInput.value = lastSearch;
  searchMovies(lastSearch);
} else {
  loadPopular();
}

/* Sauvegarder dernière recherche dans sessionStorage */
searchInput.addEventListener('input', () => {
  sessionStorage.setItem('cinelog_last_search', searchInput.value);
});
