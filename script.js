// État de l'application
let tasks = JSON.parse(localStorage.getItem('todoTasks')) || [];
let currentFilter = 'all';
let currentPage = 1;
let searchQuery = '';
const TASKS_PER_PAGE = 5;

// Éléments DOM
const taskList = document.getElementById('task-list');
const taskInput = document.getElementById('task-input');
const startTimeInput = document.getElementById('start-time');
const endTimeInput = document.getElementById('end-time');
const searchInput = document.getElementById('search-input');
const addForm = document.getElementById('add-task-form');
const taskCount = document.getElementById('task-count');
const clearCompletedBtn = document.getElementById('clear-completed');
const filterBtns = document.querySelectorAll('.filter-btn');
const paginationEl = document.getElementById('pagination');
const prevPageBtn = document.getElementById('prev-page');
const nextPageBtn = document.getElementById('next-page');
const paginationInfo = document.getElementById('pagination-info');

// Timeouts des notifications planifiées (taskId -> timeoutId)
const notificationTimeouts = new Map();

// Créer une tâche
function createTask(text, startTime = '', endTime = '') {
    return {
        id: Date.now().toString(),
        text: text.trim(),
        completed: false,
        startTime: (startTime || '').trim(),
        endTime: (endTime || '').trim()
    };
}

// Sauvegarder dans localStorage
function saveTasks() {
    localStorage.setItem('todoTasks', JSON.stringify(tasks));
}

// Filtrer les tâches (statut + recherche)
function getFilteredTasks() {
    let list;
    switch (currentFilter) {
        case 'active':
            list = tasks.filter(t => !t.completed);
            break;
        case 'completed':
            list = tasks.filter(t => t.completed);
            break;
        default:
            list = [...tasks];
    }
    const query = searchQuery.trim().toLowerCase();
    if (query) {
        list = list.filter(t => t.text.toLowerCase().includes(query));
    }
    return list;
}

// Trier par priorité : heure de début (plus tôt = plus prioritaire), puis tâches sans heure
function sortTasksByPriority(list) {
    return [...list].sort((a, b) => {
        const aHas = !!(a.startTime && a.startTime.trim());
        const bHas = !!(b.startTime && b.startTime.trim());
        if (!aHas && !bHas) return 0;
        if (!aHas) return 1;   // sans heure après
        if (!bHas) return -1;  // avec heure avant
        return (a.startTime || '').localeCompare(b.startTime || '');
    });
}

// Tâches filtrées puis triées par priorité (heure)
function getSortedFilteredTasks() {
    return sortTasksByPriority(getFilteredTasks());
}

// Nombre total de pages pour les tâches filtrées
function getTotalPages(filtered) {
    return Math.max(1, Math.ceil(filtered.length / TASKS_PER_PAGE));
}

// Tâches à afficher pour la page courante (pagination)
function getTasksForCurrentPage(filtered) {
    const total = filtered.length;
    if (total === 0) return [];
    const totalPages = getTotalPages(filtered);
    if (currentPage > totalPages) currentPage = totalPages;
    const start = (currentPage - 1) * TASKS_PER_PAGE;
    const end = start + TASKS_PER_PAGE;
    return filtered.slice(start, end);
}

// Afficher les tâches (une page à la fois, triées par priorité horaire)
function renderTasks() {
    const filtered = getSortedFilteredTasks();
    const totalPages = getTotalPages(filtered);

    if (currentPage > totalPages) currentPage = totalPages;
    const toShow = getTasksForCurrentPage(filtered);

    if (filtered.length === 0) {
        let emptyMsg;
        if (searchQuery.trim()) {
            emptyMsg = `Aucun résultat pour « ${escapeHtml(searchQuery.trim())} »`;
        } else {
            emptyMsg = currentFilter === 'all'
                ? 'Aucune tâche. Ajoutez-en une !'
                : currentFilter === 'active'
                    ? 'Aucune tâche active'
                    : 'Aucune tâche terminée';
        }
        taskList.innerHTML = `<li class="task-item empty-state">${emptyMsg}</li>`;
    } else {
        taskList.innerHTML = toShow.map(task => {
            const timeRange = formatTaskTimeRange(task.startTime, task.endTime);
            return `
            <li class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                <input 
                    type="checkbox" 
                    class="task-checkbox" 
                    ${task.completed ? 'checked' : ''}
                >
                <div class="task-content">
                    <span class="task-text">${escapeHtml(task.text)}</span>
                    ${timeRange ? `<span class="task-time">${escapeHtml(timeRange)}</span>` : ''}
                </div>
                <button class="task-delete" aria-label="Supprimer">Supprimer</button>
            </li>
        `;
        }).join('');
    }

    updatePagination(totalPages, filtered.length);
    updateStats();
    saveTasks();
}

// Mettre à jour les contrôles de pagination
function updatePagination(totalPages, totalTasks) {
    if (totalTasks <= TASKS_PER_PAGE) {
        paginationEl.style.display = 'none';
        return;
    }
    paginationEl.style.display = 'flex';
    paginationInfo.textContent = `Page ${currentPage} / ${totalPages}`;
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
}

// Formater la plage horaire d'une tâche pour l'affichage
function formatTaskTimeRange(startTime, endTime) {
    if (startTime && endTime) return `${startTime} – ${endTime}`;
    if (startTime) return `Début : ${startTime}`;
    if (endTime) return `Fin : ${endTime}`;
    return '';
}

// Échapper le HTML pour éviter les failles XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Mettre à jour les statistiques
function updateStats() {
    const activeCount = tasks.filter(t => !t.completed).length;
    taskCount.textContent = `${activeCount} tâche(s) restante(s)`;
}

// Aller à une page
function goToPage(page) {
    const filtered = getSortedFilteredTasks();
    const totalPages = getTotalPages(filtered);
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    renderTasks();
}

// Ajouter une tâche (reste sur page 1 pour voir la nouvelle tâche si liste pleine)
function addTask(e) {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (!text) return;

    const startTime = startTimeInput ? startTimeInput.value : '';
    const endTime = endTimeInput ? endTimeInput.value : '';
    tasks.push(createTask(text, startTime, endTime));
    taskInput.value = '';
    if (startTimeInput) startTimeInput.value = '';
    if (endTimeInput) endTimeInput.value = '';
    currentPage = 1;
    renderTasks();
    scheduleAllNotifications();
}

// Toggle complétion
function toggleTask(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        task.completed = !task.completed;
        renderTasks();
        scheduleAllNotifications();
    }
}

// Supprimer une tâche
function deleteTask(taskId) {
    clearNotificationForTask(taskId);
    tasks = tasks.filter(t => t.id !== taskId);
    renderTasks();
    scheduleAllNotifications();
}

// Supprimer les tâches terminées
function clearCompleted() {
    tasks = tasks.filter(t => !t.completed);
    renderTasks();
    scheduleAllNotifications();
}

// ——— Notifications ———

function requestNotificationPermission() {
    if (!('Notification' in window)) return Promise.resolve('unsupported');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    return Notification.requestPermission();
}

/** Prochaine occurrence d'une heure HH:mm (aujourd'hui ou demain) */
function getNextOccurrence(timeStr) {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(':').map(Number);
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m || 0, 0, 0);
    if (next.getTime() <= now.getTime()) {
        next.setDate(next.getDate() + 1);
    }
    return next;
}

function showTaskStartNotification(task) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const title = 'ToDo List — Début';
    const body = task.endTime
        ? `Il est l'heure de commencer : ${task.text} (jusqu'à ${task.endTime})`
        : `Il est l'heure de commencer : ${task.text}`;
    showNotification(title, body);
    notificationTimeouts.delete(`${task.id}-start`);
}

function showTaskEndNotification(task) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const title = 'ToDo List — Fin';
    const body = `L'heure de fin est atteinte pour : ${task.text}${task.endTime ? ` (${task.endTime})` : ''}`;
    showNotification(title, body);
    notificationTimeouts.delete(`${task.id}-end`);
}

function showNotification(title, body) {
    const n = new Notification(title, { body });
    n.onclick = () => {
        window.focus();
        n.close();
    };
}

function clearNotificationForTask(taskId) {
    const keyStart = `${taskId}-start`;
    const keyEnd = `${taskId}-end`;
    const idStart = notificationTimeouts.get(keyStart);
    const idEnd = notificationTimeouts.get(keyEnd);
    if (idStart != null) {
        clearTimeout(idStart);
        notificationTimeouts.delete(keyStart);
    }
    if (idEnd != null) {
        clearTimeout(idEnd);
        notificationTimeouts.delete(keyEnd);
    }
}

function scheduleAllNotifications() {
    notificationTimeouts.forEach((id) => clearTimeout(id));
    notificationTimeouts.clear();

    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = Date.now();
    tasks.forEach((task) => {
        if (task.completed) return;

        // Notification à l'heure de début
        if (task.startTime) {
            const atStart = getNextOccurrence(task.startTime);
            if (atStart) {
                const delayStart = atStart.getTime() - now;
                if (delayStart > 0) {
                    const id = setTimeout(() => showTaskStartNotification(task), delayStart);
                    notificationTimeouts.set(`${task.id}-start`, id);
                }
            }
        }

        // Notification à l'heure de fin
        if (task.endTime) {
            const atEnd = getNextOccurrence(task.endTime);
            if (atEnd) {
                const delayEnd = atEnd.getTime() - now;
                if (delayEnd > 0) {
                    const id = setTimeout(() => showTaskEndNotification(task), delayEnd);
                    notificationTimeouts.set(`${task.id}-end`, id);
                }
            }
        }
    });
}

// Changer le filtre (retour à la page 1)
function setFilter(filter) {
    currentFilter = filter;
    currentPage = 1;
    filterBtns.forEach(btn => {
        const isActive = btn.dataset.filter === filter;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    renderTasks();
}

// Gestion des événements
addForm.addEventListener('submit', addTask);

taskList.addEventListener('click', (e) => {
    const taskItem = e.target.closest('.task-item');
    if (!taskItem || taskItem.classList.contains('empty-state')) return;

    const taskId = taskItem.dataset.id;

    if (e.target.classList.contains('task-checkbox')) {
        toggleTask(taskId);
    } else if (e.target.classList.contains('task-delete')) {
        deleteTask(taskId);
    }
});

clearCompletedBtn.addEventListener('click', clearCompleted);

searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    currentPage = 1;
    renderTasks();
});

prevPageBtn.addEventListener('click', () => goToPage(currentPage - 1));
nextPageBtn.addEventListener('click', () => goToPage(currentPage + 1));

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter));
});

// Initialisation
requestNotificationPermission().then(() => {
    scheduleAllNotifications();
});
renderTasks();
