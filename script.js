(() => {
  const STORAGE_KEY = 'tasklist.tasks';
  const FILTER_KEY = 'tasklist.filter';
  const THEME_KEY = 'tasklist.theme';

  const taskForm = document.getElementById('taskForm');
  const taskInput = document.getElementById('taskInput');
  const taskList = document.getElementById('taskList');
  const filtersEl = document.getElementById('filters');
  const countEl = document.getElementById('count');
  const emptyState = document.getElementById('emptyState');
  const clearCompletedBtn = document.getElementById('clearCompleted');
  const ringFill = document.getElementById('ringFill');
  const ringLabel = document.getElementById('ringLabel');
  const themeToggle = document.getElementById('themeToggle');
  const RING_CIRCUMFERENCE = 2 * Math.PI * 27;

  let state = {
    tasks: loadTasks(),
    filter: localStorage.getItem(FILTER_KEY) || 'all',
  };

  let dragId = null;

  // ---- Persistence ----

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.error('Failed to parse stored tasks', err);
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
    } catch (err) {
      console.error('Failed to save tasks', err);
    }
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---- Theme ----

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const theme = saved || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  }

  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  });

  // ---- CRUD ----

  function addTask(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    state.tasks.unshift({
      id: uid(),
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
    });
    saveTasks();
    render();
  }

  function updateTask(id, changes) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    Object.assign(task, changes);
    saveTasks();
    render();
  }

  function deleteTask(id) {
    const li = taskList.querySelector(`[data-id="${id}"]`);
    if (li) {
      li.classList.add('is-removing');
      li.addEventListener(
        'transitionend',
        () => {
          state.tasks = state.tasks.filter((t) => t.id !== id);
          saveTasks();
          render();
        },
        { once: true }
      );
    } else {
      state.tasks = state.tasks.filter((t) => t.id !== id);
      saveTasks();
      render();
    }
  }

  function clearCompleted() {
    state.tasks = state.tasks.filter((t) => !t.completed);
    saveTasks();
    render();
  }

  function reorderTask(draggedId, targetId) {
    const fromIndex = state.tasks.findIndex((t) => t.id === draggedId);
    const toIndex = state.tasks.findIndex((t) => t.id === targetId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;
    const [moved] = state.tasks.splice(fromIndex, 1);
    state.tasks.splice(toIndex, 0, moved);
    saveTasks();
    render();
  }

  // ---- Filtering ----

  function getVisibleTasks() {
    switch (state.filter) {
      case 'active':
        return state.tasks.filter((t) => !t.completed);
      case 'completed':
        return state.tasks.filter((t) => t.completed);
      default:
        return state.tasks;
    }
  }

  function setFilter(filter) {
    state.filter = filter;
    localStorage.setItem(FILTER_KEY, filter);
    render();
  }

  // ---- Rendering ----

  function render() {
    renderFilters();
    renderList();
    renderCount();
    renderRing();
  }

  function renderFilters() {
    [...filtersEl.children].forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === state.filter);
    });
  }

  function renderList() {
    const visible = getVisibleTasks();
    taskList.innerHTML = '';

    emptyState.classList.toggle('is-visible', visible.length === 0);

    visible.forEach((task, index) => {
      const li = document.createElement('li');
      li.className = 'task';
      li.dataset.id = task.id;
      li.draggable = true;
      li.style.animationDelay = `${index * 30}ms`;

      li.innerHTML = `
        <span class="task__handle" data-action="handle">⠿</span>
        <button class="task__checkbox ${task.completed ? 'is-checked' : ''}" data-action="toggle" aria-label="Toggle complete"></button>
        <input
          class="task__text ${task.completed ? 'is-completed' : ''}"
          value="${escapeHtml(task.text)}"
          data-action="edit"
          readonly
        />
        <button class="task__edit" data-action="enable-edit" aria-label="Edit task">✎</button>
        <button class="task__delete" data-action="delete" aria-label="Delete task">✕</button>
      `;

      taskList.appendChild(li);
    });
  }

  function renderCount() {
    const activeCount = state.tasks.filter((t) => !t.completed).length;
    countEl.textContent = `${activeCount} task${activeCount === 1 ? '' : 's'} left`;
  }

  function renderRing() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    const offset = RING_CIRCUMFERENCE - (pct / 100) * RING_CIRCUMFERENCE;
    ringFill.style.strokeDashoffset = offset;
    ringLabel.textContent = `${pct}%`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- Confetti burst on completion ----

  function spawnConfetti(originEl) {
    const rect = originEl.getBoundingClientRect();
    const colors = ['var(--accent)', 'var(--done)', 'var(--accent-2)'];
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement('span');
      dot.className = 'confetti';
      const angle = (Math.PI * 2 * i) / 8;
      const distance = 22 + Math.random() * 14;
      dot.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
      dot.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
      dot.style.background = colors[i % colors.length];
      dot.style.left = `${rect.left + rect.width / 2 + window.scrollX}px`;
      dot.style.top = `${rect.top + rect.height / 2 + window.scrollY}px`;
      document.body.appendChild(dot);
      dot.addEventListener('animationend', () => dot.remove());
    }
  }

  // ---- Event listeners (delegated) ----

  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addTask(taskInput.value);
    taskInput.value = '';
    taskInput.focus();
  });

  filtersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.filters__btn');
    if (!btn) return;
    setFilter(btn.dataset.filter);
  });

  clearCompletedBtn.addEventListener('click', clearCompleted);

  taskList.addEventListener('click', (e) => {
    const li = e.target.closest('.task');
    if (!li) return;
    const id = li.dataset.id;
    const action = e.target.dataset.action;

    if (action === 'toggle') {
      const task = state.tasks.find((t) => t.id === id);
      const willComplete = !task.completed;
      updateTask(id, { completed: willComplete });
      if (willComplete) spawnConfetti(e.target);
    } else if (action === 'delete') {
      deleteTask(id);
    } else if (action === 'enable-edit') {
      const input = li.querySelector('[data-action="edit"]');
      input.readOnly = false;
      input.focus();
      input.select();
    }
  });

  taskList.addEventListener('keydown', (e) => {
    if (e.target.dataset.action !== 'edit') return;
    if (e.key === 'Enter') {
      e.target.blur();
    } else if (e.key === 'Escape') {
      e.target.value = state.tasks.find((t) => t.id === e.target.closest('.task').dataset.id).text;
      e.target.blur();
    }
  });

  taskList.addEventListener(
    'focusout',
    (e) => {
      if (e.target.dataset.action !== 'edit') return;
      const li = e.target.closest('.task');
      const id = li.dataset.id;
      e.target.readOnly = true;
      const newText = e.target.value.trim();
      if (newText) {
        updateTask(id, { text: newText });
      } else {
        deleteTask(id);
      }
    },
    true
  );

  // ---- Drag-to-reorder (delegated) ----

  taskList.addEventListener('dragstart', (e) => {
    const li = e.target.closest('.task');
    if (!li) return;
    dragId = li.dataset.id;
    li.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
  });

  taskList.addEventListener('dragend', (e) => {
    const li = e.target.closest('.task');
    if (li) li.classList.remove('is-dragging');
    dragId = null;
  });

  taskList.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  taskList.addEventListener('drop', (e) => {
    e.preventDefault();
    const li = e.target.closest('.task');
    if (!li || !dragId) return;
    const targetId = li.dataset.id;
    reorderTask(dragId, targetId);
  });

  // ---- Init ----

  initTheme();
  render();
})();