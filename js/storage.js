// Storage Engine using IndexedDB for Project Management
const DB_NAME = 'CassavaProjectsDB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

let dbInstance = null;

function initStorage() {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      return resolve(dbInstance);
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Database failed to open', event);
      reject(event);
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

const ProjectStorage = {
  async getAllProjects() {
    const db = await initStorage();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        // Sort by timestamp desc
        const projects = request.result || [];
        projects.sort((a, b) => b.timestamp - a.timestamp);
        resolve(projects);
      };

      request.onerror = (err) => {
        reject(err);
      };
    });
  },

  async getProject(id) {
    const db = await initStorage();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = (err) => {
        reject(err);
      };
    });
  },

  async saveProject(project) {
    const db = await initStorage();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      const record = {
        id: project.id,
        name: project.name,
        timestamp: Date.now(),
        selected_size: project.selected_size || '360:360',
        // Raw text containing the AIO string directly so that it's lightweight and quick to save
        aio_data: project.aio_data || ''
      };

      const request = store.put(record);

      request.onsuccess = () => {
        resolve(record);
      };

      request.onerror = (err) => {
        reject(err);
      };
    });
  },

  async deleteProject(id) {
    const db = await initStorage();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = (err) => {
        reject(err);
      };
    });
  }
};

window.ProjectStorage = ProjectStorage;
