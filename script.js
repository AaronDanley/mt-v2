let movies = [];  // Watchlist starts empty

const apiKey = 'https://www.omdbapi.com/?apikey=trilogy';
const grid = document.getElementById('movieGrid');
const searchInput = document.getElementById('movieSearchInput');
const searchDropdown = document.getElementById('searchDropdown');
const watchlistBadge = document.getElementById('watchlistBadge');
let currentIndex = 0;
const batchSize = 10;
let isLoading = false;
let searchTimeout;
let movieData = {};  // Cache for movie data

async function fetchMoviePoster(title) {
  const url = `${apiKey}&t=${encodeURIComponent(title)}`;
  const response = await fetch(url);
  const data = await response.json();
  return data;
}

function createMovieCard(movie, title) {
  const card = document.createElement('article');
  card.className = 'movie-card';

  const isEmptyState = ['dune', 'interstellar'].includes(title.toLowerCase());
  const initialState = isEmptyState ? 'empty' : (Math.random() < 0.5 ? 'liked' : 'disliked');

  card.innerHTML = `
    <div class="poster-wrap">
      <img src="${movie.Poster !== 'N/A' ? movie.Poster : 'https://placehold.co/600x900/0f172a/94a3b8?text=No+Poster'}" alt="${movie.Title || title} poster" />
      <div class="rating-badge">IMDb ${movie.imdbRating || 'N/A'}</div>
      <button class="vote-btn ${initialState}" type="button" aria-label="${initialState === 'liked' ? 'Mark as disliked' : initialState === 'disliked' ? 'Mark as liked' : 'Mark as liked'}">
        <i class="bi ${initialState === 'liked' ? 'bi-hand-thumbs-up-fill' : initialState === 'disliked' ? 'bi-hand-thumbs-down-fill' : 'bi-hand-thumbs-up'}"></i>
      </button>
    </div>
    <div class="card-content">
      <h2>${movie.Title || title}</h2>
      <p>${movie.Genre || 'Genre unavailable'}</p>
      <p><span class="mpaa-badge">${movie.Rated || 'N/A'}</span>${movie.Year || 'N/A'} • ${movie.Runtime || 'N/A'}</p>
    </div>
  `;

  const button = card.querySelector('.vote-btn');
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    const isEmpty = button.classList.contains('empty');
    const currentlyLiked = button.classList.contains('liked');

    button.classList.toggle('empty', false);
    button.classList.toggle('liked', isEmpty || !currentlyLiked);
    button.classList.toggle('disliked', !isEmpty && currentlyLiked);

    const nextState = button.classList.contains('liked') ? 'liked' : 'disliked';
    button.setAttribute('aria-label', nextState === 'liked' ? 'Mark as disliked' : 'Mark as liked');
    const icon = button.querySelector('i');
    icon.className = `bi ${nextState === 'liked' ? 'bi-hand-thumbs-up-fill' : 'bi-hand-thumbs-down-fill'}`;
  });

  return card;
}

async function loadMoreMovies() {
  if (isLoading || currentIndex >= movies.length) return;
  
  isLoading = true;
  const endIndex = Math.min(currentIndex + batchSize, movies.length);
  
  for (let i = currentIndex; i < endIndex; i++) {
    const title = movies[i];
    const movie = await fetchMoviePoster(title);
    const card = createMovieCard(movie, title);
    grid.appendChild(card);
  }
  
  currentIndex = endIndex;
  isLoading = false;
}

// Intersection Observer to detect when user scrolls near bottom
const sentinel = document.createElement('div');
sentinel.id = 'load-more-sentinel';
sentinel.style.height = '100px';

grid.parentElement.appendChild(sentinel);

const observer = new IntersectionObserver((entries) => {
  if (entries[0].isIntersecting && currentIndex < movies.length) {
    loadMoreMovies();
  }
}, { rootMargin: '100px' });

observer.observe(sentinel);

// Load initial batch
loadMoreMovies();

// Search functionality
async function searchMovies(query) {
  if (!query.trim()) {
    searchDropdown.innerHTML = '';
    searchDropdown.style.display = 'none';
    return;
  }

  const url = `${apiKey}&s=${encodeURIComponent(query)}&type=movie`;
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.Search && data.Search.length > 0) {
      const results = data.Search.slice(0, 8);  // Show top 8 results
      searchDropdown.innerHTML = results.map(movie => `
        <div class="search-result-item" data-imdbid="${movie.imdbID}" data-title="${movie.Title}" data-year="${movie.Year}">
          <img src="${movie.Poster !== 'N/A' ? movie.Poster : 'https://placehold.co/60x90/0f172a/94a3b8?text=No+Poster'}" alt="${movie.Title}" />
          <div class="result-info">
            <div class="result-title">${movie.Title}</div>
            <div class="result-year">${movie.Year}</div>
          </div>
        </div>
      `).join('');
      searchDropdown.style.display = 'block';
      
      // Add click handlers to results
      document.querySelectorAll('.search-result-item').forEach(item => {
        item.addEventListener('click', () => addMovieFromSearch(item));
      });
    } else {
      searchDropdown.innerHTML = '<div class="search-no-results">No movies found</div>';
      searchDropdown.style.display = 'block';
    }
  } catch (error) {
    console.error('Search error:', error);
    searchDropdown.innerHTML = '<div class="search-no-results">Error searching movies</div>';
    searchDropdown.style.display = 'block';
  }
}

function addMovieFromSearch(resultItem) {
  const imdbId = resultItem.dataset.imdbid;
  const title = resultItem.dataset.title;
  
  // Fetch full movie details
  fetchMoviePoster(title).then(movie => {
    // Add to beginning of movies array
    movies.unshift(title);
    movieData[title] = movie;
    
    // Add card to beginning of grid
    const card = createMovieCard(movie, title);
    grid.insertBefore(card, grid.firstChild);
    
    // Update badge
    updateWatchlistBadge();
    
    // Clear search
    searchInput.value = '';
    searchDropdown.innerHTML = '';
    searchDropdown.style.display = 'none';
  });
}

function updateWatchlistBadge() {
  watchlistBadge.textContent = `${movies.length} Title${movies.length !== 1 ? 's' : ''}`;
}

// Search input event listener with debouncing
searchInput.addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    searchMovies(e.target.value);
  }, 300);
});

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-container')) {
    searchDropdown.style.display = 'none';
  }
});

// Show dropdown when input is focused
searchInput.addEventListener('focus', () => {
  if (searchInput.value.trim() && searchDropdown.innerHTML) {
    searchDropdown.style.display = 'block';
  }
});
