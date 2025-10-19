
import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';

declare const firebase: any;

// --- DRAFT FOR INITIAL FIRESTORE DATA ---
/*
  This is the structure you should use to set up your Firestore database.
  You need to create these documents manually for the first time.

  1. Collection: 'config', Document: 'appConfig'
     {
       "latestVersion": 1
     }

  2. Collection: 'content', Document: 'v1'
     (Paste the content of `initialContent` object below here)
*/
const initialContent = {
    menus: [
        {
            id: 'primo-grado', title: 'Primo Grado',
            subMenus: [
                { id: 'apertura-lavori', title: 'Apertura Lavori', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'iniziazione', title: 'Iniziazione', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'chiusura-lavori', title: 'Chiusura Lavori', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
            ],
            allowedRoles: ['apprendisti', 'compagni', 'maestri', 'developer']
        },
        {
            id: 'secondo-grado', title: 'Secondo Grado',
            subMenus: [
                { id: 'apertura-lavori-2', title: 'Apertura Lavori', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'passaggio-compagno', title: 'Passaggio a Compagno', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'chiusura-lavori-2', title: 'Chiusura Lavori', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
            ],
            allowedRoles: ['compagni', 'maestri', 'developer']
        },
        {
            id: 'terzo-grado', title: 'Terzo Grado',
            subMenus: [
                { id: 'ripresa-lavori', title: 'Ripresa Lavori', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'elevazione-maestro', title: 'Elevazione a Maestro', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'sospensione-lavori', title: 'Sospensione Lavori', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
            ],
            allowedRoles: ['maestri', 'developer']
        },
        {
            id: 'agapi', title: 'Agapi',
            subMenus: [
                { id: 'primavera', title: 'Primavera', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'estate', title: 'Estate', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'autunno', title: 'Autunno', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
                { id: 'inverno', title: 'Inverno', buttons: Array(10).fill(null).map((_, i) => ({ id: i, title: `Brano ${i + 1}`, url: null })) },
            ],
            allowedRoles: ['apprendisti', 'compagni', 'maestri', 'developer']
        },
    ]
};

// --- IMPORTANT: REPLACE WITH YOUR FIREBASE CONFIG ---
const firebaseConfig = {

  apiKey: "AIzaSyAUcI1Th4RlapZ18jLUExLkEVwHPhryztE",

  authDomain: "app-lira-e-spada.firebaseapp.com",

  projectId: "app-lira-e-spada",

  storageBucket: "app-lira-e-spada.firebasestorage.app",

  messagingSenderId: "1067062379211",

  appId: "1:1067062379211:web:9c5724db0ac5a99bc3514e"

};

// ---------------------------------------------------

const isFirebaseConfigured = firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY";

// --- FIREBASE INITIALIZATION ---
let db;
if (isFirebaseConfigured) {
    try {
        firebase.initializeApp(firebaseConfig);
        db = firebase.firestore();
    } catch (error) {
        console.error("Firebase initialization error:", error);
    }
}

type ViewState =
    | { type: 'login' }
    | { type: 'main' }
    | { type: 'submenu', data: any }
    | { type: 'musicgrid', data: { menuId: string, subMenuId: string } };

const App = () => {
    const [user, setUser] = useState(null);
    const [view, setView] = useState<ViewState>({ type: 'login' });
    const [viewStack, setViewStack] = useState<ViewState[]>([]);
    const [content, setContent] = useState(null);
    const [loading, setLoading] = useState({ active: true, message: 'Inizializzazione...' });
    const [error, setError] = useState('');

    const audioRef = useRef(new Audio());
    const [nowPlaying, setNowPlaying] = useState<string | null>(null);

    // On App Mount: check for updates
    useEffect(() => {
        const checkForUpdates = async () => {
            if (!db) {
                if(isFirebaseConfigured) {
                    alert("Connessione a Firebase non riuscita. Controlla la console per errori.");
                }
                setLoading({ active: false, message: '' });
                return;
            };
            try {
                const configDoc = await db.collection('config').doc('appConfig').get();
                if (!configDoc.exists) throw new Error("Config not found");

                const remoteVersion = configDoc.data().latestVersion;
                const localVersion = localStorage.getItem('contentVersion');

                if (!localVersion || Number(localVersion) < remoteVersion) {
                    localStorage.removeItem('user');
                    localStorage.removeItem('cachedContent');
                    if (localVersion) { // Only show alert if they were logged in before
                        alert("Nuovi contenuti disponibili. Effettua nuovamente il login per scaricarli.");
                    }
                } else {
                    const storedUser = localStorage.getItem('user');
                    const cachedContent = localStorage.getItem('cachedContent');
                    if (storedUser && cachedContent) {
                        setUser(JSON.parse(storedUser));
                        setContent(JSON.parse(cachedContent));
                        setView({ type: 'main' });
                    }
                }
            } catch (err) {
                console.error("Error checking for updates:", err);
                alert("Impossibile verificare gli aggiornamenti. L'app funzionerà in modalità offline con i dati salvati, se disponibili.");
                 const storedUser = localStorage.getItem('user');
                 const cachedContent = localStorage.getItem('cachedContent');
                 if (storedUser && cachedContent) {
                     setUser(JSON.parse(storedUser));
                     setContent(JSON.parse(cachedContent));
                     setView({ type: 'main' });
                 }
            } finally {
                setLoading({ active: false, message: '' });
            }
        };
        
        if (isFirebaseConfigured) {
            checkForUpdates();
        } else {
             setLoading({ active: false, message: '' });
        }
    }, []);

    // Stop audio on view change
    useEffect(() => {
        audioRef.current.pause();
        setNowPlaying(null);
    }, [view]);

    const handleLogin = async (username, password) => {
        if (!db) {
            setError("Firebase non è configurato correttamente.");
            return;
        }
        setLoading({ active: true, message: 'Accesso in corso...' });
        setError('');
        const roles = {
            'liraespada-admin168': { role: 'developer', name: 'Sviluppatore' },
            'apprendisti-boaz1': { role: 'apprendisti', name: 'Apprendista' },
            'compagni-jakin2': { role: 'compagni', name: 'Compagno' },
            'maestri-tubalcain3': { role: 'maestri', name: 'Maestro' },
        };
        const key = `${username.toLowerCase()}-${password}`;
        const userData = roles[key];

        if (userData) {
            try {
                const configDoc = await db.collection('config').doc('appConfig').get();
                const latestVersion = configDoc.data().latestVersion;

                setLoading({ active: true, message: 'Download dei contenuti...' });
                const contentDoc = await db.collection('content').doc(`v${latestVersion}`).get();
                if (!contentDoc.exists) throw new Error("Contenuti non trovati.");
                
                const remoteContent = contentDoc.data();
                
                setLoading({ active: true, message: 'Caching audio per l\'offline...' });
                await cacheAudioContent(remoteContent, latestVersion);

                localStorage.setItem('contentVersion', String(latestVersion));
                localStorage.setItem('cachedContent', JSON.stringify(remoteContent));
                localStorage.setItem('user', JSON.stringify(userData));
                
                setContent(remoteContent);
                setUser(userData);
                setView({ type: 'main' });
                setViewStack([]);

            } catch (err) {
                console.error("Login/Content fetch error:", err);
                setError("Errore nel recupero dei dati. Controlla la connessione.");
            } finally {
                setLoading({ active: false, message: '' });
            }
        } else {
            setError('Credenziali non valide.');
            setLoading({ active: false, message: '' });
        }
    };
    
    const cacheAudioContent = async (contentData, version) => {
        const cacheName = `audio-cache-v${version}`;
        const urlsToCache = [];
        contentData.menus.forEach(menu => {
            menu.subMenus.forEach(subMenu => {
                subMenu.buttons.forEach(button => {
                    if (button.url) {
                        urlsToCache.push(button.url);
                    }
                });
            });
        });
        
        if ('caches' in window && urlsToCache.length > 0) {
            try {
                const cache = await caches.open(cacheName);
                await cache.addAll(urlsToCache);
            } catch(e) {
                console.warn("Some audio files failed to cache. This might be due to CORS issues on the hosting provider (like GitHub). The app will try to stream them online.", e);
            }

            const keys = await caches.keys();
            for (const key of keys) {
                if (key !== cacheName) {
                    await caches.delete(key);
                }
            }
        }
    };

    const navigateTo = (newView) => {
        setViewStack([...viewStack, view]);
        setView(newView);
    };

    const navigateBack = () => {
        const previousView = viewStack[viewStack.length - 1];
        if (previousView) {
            setView(previousView);
            setViewStack(viewStack.slice(0, -1));
        }
    };
    
    const handlePlayTrack = async (menuId, subMenuId, track) => {
        const trackIdentifier = `${menuId}-${subMenuId}-${track.id}`;

        if (nowPlaying === trackIdentifier) {
            audioRef.current.pause();
            setNowPlaying(null);
            return;
        }

        if (!track.url) return;
        
        setNowPlaying(trackIdentifier);
        
        let audioSrc = track.url;
        if ('caches' in window) {
            const version = localStorage.getItem('contentVersion');
            const cacheName = `audio-cache-v${version}`;
            const cache = await caches.open(cacheName);
            const response = await cache.match(track.url);
            if (response) {
                const blob = await response.blob();
                audioSrc = URL.createObjectURL(blob);
            }
        }
        
        audioRef.current.src = audioSrc;
        audioRef.current.play().catch(e => {
            console.error("Error playing audio:", e);
            setNowPlaying(null);
        });
    };
    
    const handleContentUpdate = (newContent) => {
        setContent(newContent);
    };
    
    const handlePublish = async () => {
        if (user.role !== 'developer' || !window.confirm("Sei sicuro di voler pubblicare le modifiche? Tutti gli utenti dovranno effettuare nuovamente il login.")) {
            return;
        }
        if (!db) {
             alert("Firebase non è configurato correttamente.");
             return;
        }
        
        setLoading({ active: true, message: 'Pubblicazione in corso...' });
        try {
            const configDocRef = db.collection('config').doc('appConfig');
            const configDoc = await configDocRef.get();
            const currentVersion = configDoc.data().latestVersion;
            const newVersion = currentVersion + 1;

            await db.collection('content').doc(`v${newVersion}`).set(content);
            await configDocRef.update({ latestVersion: newVersion });
            
            localStorage.setItem('contentVersion', String(newVersion));
            localStorage.setItem('cachedContent', JSON.stringify(content));
            
            alert(`Pubblicazione completata alla versione ${newVersion}!`);
        } catch(err) {
            console.error("Publishing error:", err);
            alert("Errore durante la pubblicazione.");
        } finally {
            setLoading({ active: false, message: '' });
        }
    };

    if (!isFirebaseConfigured) {
        return (
            <div className="config-error-container">
                <h1>Configurazione Firebase Mancante</h1>
                <p>Per favore, inserisci le tue credenziali Firebase nel file <code>index.tsx</code>.</p>
                <p>Devi sostituire i valori segnaposto in <code>firebaseConfig</code>.</p>
            </div>
        );
    }

    const getHeaderTitle = () => {
        if (!user) return 'R.L. Lira e Spada N.168';
        switch (view.type) {
            case 'main': return `Benvenuto, ${user.name}`;
            case 'submenu': return view.data.title;
            case 'musicgrid': {
                if (!content) return '';
                const { menuId, subMenuId } = view.data;
                const menu = content.menus.find(m => m.id === menuId);
                const subMenu = menu?.subMenus.find(sm => sm.id === subMenuId);
                return subMenu?.title || '';
            }
            default: return 'R.L. Lira e Spada N.168';
        }
    };
    
    const renderView = () => {
        if (!user) {
            return <LoginPage onLogin={handleLogin} error={error} />;
        }
        switch (view.type) {
            case 'main':
                return <MainMenu user={user} menus={content.menus} onSelectMenu={(menu) => navigateTo({ type: 'submenu', data: menu })} />;
            case 'submenu':
                return <SubMenuPage menu={view.data} onSelectSubMenu={(subMenu) => navigateTo({ type: 'musicgrid', data: { menuId: view.data.id, subMenuId: subMenu.id }})} />;
            case 'musicgrid': {
                 if (!content) return null;
                 const { menuId, subMenuId } = view.data;
                 const menu = content.menus.find(m => m.id === menuId);
                 const subMenu = menu?.subMenus.find(sm => sm.id === subMenuId);
                 if (!menu || !subMenu) return <div>Errore: Contenuto non trovato.</div>;
                return <MusicGridPage menu={menu} subMenu={subMenu} nowPlaying={nowPlaying} onPlayTrack={handlePlayTrack} onContentUpdate={handleContentUpdate} user={user} originalContent={content} />;
            }
            default:
                return <LoginPage onLogin={handleLogin} error={error} />;
        }
    };

    return (
        <div className="app-container">
            {loading.active && (
                <div className="loader-overlay">
                    <div className="spinner"></div>
                    <p>{loading.message}</p>
                </div>
            )}
            {user && view.type !== 'login' && <Header title={getHeaderTitle()} viewType={view.type} onBack={navigateBack} isDeveloper={user.role === 'developer'} onPublish={handlePublish} />}
            {content || !user ? renderView() : null}
        </div>
    );
};

const Header = ({ title, viewType, onBack, isDeveloper, onPublish }) => {
    return (
        <header className="app-header">
             {viewType !== 'main' ? (
                <button onClick={onBack} className="icon-button"><i className="fas fa-arrow-left"></i></button>
            ) : <div></div>}
            <h2>{title}</h2>
            {isDeveloper && viewType === 'main' ? (
                <button onClick={onPublish} className="publish-button">PUBBLICA</button>
            ) : <div></div>}
        </header>
    );
};

const LoginPage = ({ onLogin, error }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        onLogin(username, password);
    };

    return (
        <div className="login-container">
            <h1>R.L. Lira e Spada N.168</h1>
            <form onSubmit={handleSubmit}>
                <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
                <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                <button type="submit">Accedi</button>
            </form>
            <p className="login-error">{error}</p>
        </div>
    );
};

const MainMenu = ({ user, menus, onSelectMenu }) => {
    const filteredMenus = menus.filter(menu => menu.allowedRoles.includes(user.role));
    return (
        <div className="content-area">
            <div className="menu-list">
                {filteredMenus.map(menu => (
                    <div key={menu.id} id={menu.id} className="menu-item" onClick={() => onSelectMenu(menu)}>
                        <span>{menu.title}</span>
                        <i className="fas fa-chevron-right"></i>
                    </div>
                ))}
            </div>
        </div>
    );
};

const SubMenuPage = ({ menu, onSelectSubMenu }) => {
    return (
        <div className={`page-view submenu-page ${menu.id}-bg`}>
            <div className="submenu-list">
                {menu.subMenus.map(subMenu => (
                    <div key={subMenu.id} className="submenu-item" onClick={() => onSelectSubMenu(subMenu)}>
                        <span>{subMenu.title}</span>
                         <i className="fas fa-chevron-right"></i>
                    </div>
                ))}
            </div>
        </div>
    );
};

const MusicGridPage = ({ menu, subMenu, nowPlaying, onPlayTrack, onContentUpdate, user, originalContent }) => {
    const [editingTrack, setEditingTrack] = useState(null);

    const handleUpdate = (updatedButton) => {
        // Use structuredClone for a more robust deep copy if available, otherwise fallback to JSON method.
        const newContent = typeof structuredClone === 'function' 
            ? structuredClone(originalContent) 
            : JSON.parse(JSON.stringify(originalContent));

        const menuIndex = newContent.menus.findIndex(m => m.id === menu.id);
        if (menuIndex === -1) return;
        const subMenuIndex = newContent.menus[menuIndex].subMenus.findIndex(sm => sm.id === subMenu.id);
        if (subMenuIndex === -1) return;
        const buttonIndex = newContent.menus[menuIndex].subMenus[subMenuIndex].buttons.findIndex(b => b.id === updatedButton.id);
        if (buttonIndex === -1) return;
        
        newContent.menus[menuIndex].subMenus[subMenuIndex].buttons[buttonIndex] = updatedButton;
        onContentUpdate(newContent);
    };

    const handleDelete = (trackId) => {
        if (window.confirm("Sei sicuro di voler resettare questo brano? L'URL e il titolo verranno rimossi.")) {
            const newContent = typeof structuredClone === 'function' 
                ? structuredClone(originalContent) 
                : JSON.parse(JSON.stringify(originalContent));

            const menuIndex = newContent.menus.findIndex(m => m.id === menu.id);
            if (menuIndex === -1) return;
            const subMenuIndex = newContent.menus[menuIndex].subMenus.findIndex(sm => sm.id === subMenu.id);
            if (subMenuIndex === -1) return;
            const buttonIndex = newContent.menus[menuIndex].subMenus[subMenuIndex].buttons.findIndex(b => b.id === trackId);
            if (buttonIndex === -1) return;
            
            const originalButtonId = newContent.menus[menuIndex].subMenus[subMenuIndex].buttons[buttonIndex].id;
            newContent.menus[menuIndex].subMenus[subMenuIndex].buttons[buttonIndex].url = null;
            newContent.menus[menuIndex].subMenus[subMenuIndex].buttons[buttonIndex].title = `Brano ${originalButtonId + 1}`;
            onContentUpdate(newContent);
        }
    };
    
    return (
        <div className={`page-view submenu-page ${menu.id}-bg`}>
            <div className="music-grid">
                {subMenu.buttons.map(track => {
                    const trackIdentifier = `${menu.id}-${subMenu.id}-${track.id}`;
                    const isPlaying = nowPlaying === trackIdentifier;
                    return (
                        <div key={track.id} className={`music-button ${track.url ? '' : 'disabled'} ${isPlaying ? 'playing' : ''}`} onClick={() => onPlayTrack(menu.id, subMenu.id, track)}>
                            {user.role === 'developer' && (
                                <div className="dev-controls">
                                    <button className="icon-button" aria-label="Modifica brano" onClick={(e) => { e.stopPropagation(); setEditingTrack(track); }}><i className="fas fa-pencil-alt"></i></button>
                                    <button className="icon-button" aria-label="Elimina brano" onClick={(e) => { e.stopPropagation(); handleDelete(track.id); }}><i className="fas fa-trash"></i></button>
                                </div>
                            )}
                            <div className="music-button-content">
                                <span className="track-title">{track.title}</span>
                            </div>
                        </div>
                    );
                })}
            </div>
            {editingTrack && (
                <EditTrackModal 
                    track={editingTrack}
                    onClose={() => setEditingTrack(null)}
                    onSave={handleUpdate}
                />
            )}
        </div>
    );
};

const EditTrackModal = ({ track, onClose, onSave }) => {
    const [title, setTitle] = useState(track.title);
    const [url, setUrl] = useState(track.url || '');

    const handleSave = () => {
        onSave({ ...track, title, url: url.trim() || null });
        onClose();
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <h3>Modifica Brano</h3>
                <div className="form-group">
                    <label htmlFor="track-title">Titolo</label>
                    <input id="track-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="form-group">
                    <label htmlFor="track-url">URL Brano (da GitHub, etc.)</label>
                    <input id="track-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
                </div>
                <div className="modal-actions">
                    <button className="btn-secondary" onClick={onClose}>Annulla</button>
                    <button className="btn-primary" onClick={handleSave}>Salva</button>
                </div>
            </div>
        </div>
    );
};

const container = document.getElementById('root');
if (container) {
    const root = ReactDOM.createRoot(container);
    root.render(<App />);
}
