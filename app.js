import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    updateDoc, 
    deleteDoc, 
    doc, 
    onSnapshot, 
    query, 
    orderBy, 
    getDocs,
    Timestamp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ============ CONFIGURACIÓN DE FIREBASE ============
const firebaseConfig = {
    apiKey: "AIzaSyBsxry1F19p-i314mj_q-Q54u6lSrsFHw4",
    authDomain: "registro-spl.firebaseapp.com",
    projectId: "registro-spl",
    storageBucket: "registro-spl.firebasestorage.app",
    messagingSenderId: "682717634498",
    appId: "1:682717634498:web:4086ea59d8a36251a9005b"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const mototaxisRef = collection(db, "mototaxis");
const q = query(mototaxisRef, orderBy("fecha", "desc"));

// Variables globales
let allMototaxis = [];
let currentDeleteId = null;

// ============ FUNCIONES AUXILIARES ============
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    const toastMsg = toast.querySelector('.toast-message');
    toastMsg.textContent = message;
    toast.classList.remove('hidden');
    
    if (isError) {
        toast.classList.add('error');
    } else {
        toast.classList.remove('error');
    }
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// Generar matrícula oficial
async function generarMatricula(municipioCode) {
    try {
        const snapshot = await getDocs(mototaxisRef);
        let maxNumero = 0;
        
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.matricula && data.matricula.includes(municipioCode)) {
                const parts = data.matricula.split(' ');
                if (parts.length >= 3) {
                    const num = parseInt(parts[2]);
                    if (!isNaN(num) && num > maxNumero) maxNumero = num;
                }
            }
        });
        
        const correlativo = (maxNumero + 1).toString().padStart(3, '0');
        const letrasPosibles = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const letras = Array.from({ length: 3 }, () => {
            return letrasPosibles.charAt(Math.floor(Math.random() * letrasPosibles.length));
        }).join('');
        
        return `M ${municipioCode} ${correlativo} ${letras}`;
    } catch (error) {
        console.error("Error generando matrícula:", error);
        const tempLetras = Math.random().toString(36).substring(2, 5).toUpperCase();
        return `M ${municipioCode} 001 ${tempLetras}`;
    }
}

// ============ CRUD OPERACIONES ============
// Crear o Actualizar
async function saveMototaxi(data, id = null) {
    try {
        if (id) {
            // UPDATE
            const docRef = doc(db, "mototaxis", id);
            await updateDoc(docRef, {
                ...data,
                updatedAt: Timestamp.now()
            });
            showToast("✅ Mototaxi actualizado exitosamente");
        } else {
            // CREATE - Generar matrícula solo para nuevos registros
            const matricula = await generarMatricula(data.municipioId);
            await addDoc(mototaxisRef, {
                ...data,
                matricula,
                fecha: Timestamp.now(),
                activo: true
            });
            showToast(`✅ Mototaxi registrado con matrícula: ${matricula}`);
        }
        resetForm();
        return true;
    } catch (error) {
        console.error("Error al guardar:", error);
        showToast("❌ Error: " + error.message, true);
        return false;
    }
}

// Eliminar
async function deleteMototaxi(id) {
    try {
        const docRef = doc(db, "mototaxis", id);
        await deleteDoc(docRef);
        showToast("🗑️ Mototaxi eliminado correctamente");
        closeDeleteModal();
        return true;
    } catch (error) {
        console.error("Error al eliminar:", error);
        showToast("❌ Error al eliminar: " + error.message, true);
        return false;
    }
}

// Cargar datos para editar
function editMototaxi(moto) {
    document.getElementById('formTitle').innerHTML = "✏️ Editar mototaxi";
    document.getElementById('editId').value = moto.id;
    document.getElementById('nombrePropietario').value = moto.nombrePropietario;
    document.getElementById('dpi').value = moto.dpi;
    document.getElementById('domicilio').value = moto.domicilio;
    document.getElementById('modelo').value = moto.modelo;
    document.getElementById('color').value = moto.color;
    document.getElementById('seguroVida').value = moto.seguroVida;
    document.getElementById('municipio').value = moto.municipioId;
    
    document.getElementById('cancelEditBtn').classList.remove('hidden');
    
    // Scroll al formulario
    document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
    
    showToast("✏️ Modo edición activado. Realiza los cambios y guarda.");
}

// Resetear formulario
function resetForm() {
    document.getElementById('mototaxiForm').reset();
    document.getElementById('editId').value = '';
    document.getElementById('formTitle').innerHTML = "📝 Registrar nuevo mototaxi";
    document.getElementById('cancelEditBtn').classList.add('hidden');
}

// ============ RENDERIZADO DE LISTA ============
function renderList(filterText = '') {
    const container = document.getElementById('mototaxiList');
    if (!container) return;
    
    let filteredData = allMototaxis;
    if (filterText) {
        const searchLower = filterText.toLowerCase();
        filteredData = allMototaxis.filter(item => 
            item.nombrePropietario?.toLowerCase().includes(searchLower) ||
            item.matricula?.toLowerCase().includes(searchLower) ||
            item.municipioNombre?.toLowerCase().includes(searchLower) ||
            item.modelo?.toLowerCase().includes(searchLower) ||
            item.dpi?.includes(searchLower)
        );
    }
    
    if (filteredData.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 3rem;">
                <span style="font-size: 3rem;">🔍</span>
                <p>No se encontraron mototaxis registrados</p>
                <small>Comienza registrando el primer mototaxi 👆</small>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filteredData.map(moto => `
        <div class="card">
            <div class="card-header">
                <span class="placa">${moto.matricula || 'S/N'}</span>
                <span class="fecha">${moto.fecha ? new Date(moto.fecha.toDate()).toLocaleDateString('es-GT') : 'Fecha no disponible'}</span>
            </div>
            <div class="card-content">
                <p><strong>👤 Propietario:</strong> ${moto.nombrePropietario || 'N/A'}</p>
                <p><strong>🆔 DPI:</strong> ${moto.dpi || 'N/A'}</p>
                <p><strong>🏍️ Mototaxi:</strong> ${moto.modelo || 'N/A'} - ${moto.color || 'N/A'}</p>
                <p><strong>📍 Municipio:</strong> ${moto.municipioNombre || 'N/A'}</p>
                <p><strong>🛡️ Seguro:</strong> ${moto.seguroVida || 'N/A'}</p>
            </div>
            <div class="card-actions">
                <button class="btn-view" onclick="viewDetails('${moto.id}')">👁️ Ver</button>
                <button class="btn-edit" onclick="editMototaxiFromGlobal('${moto.id}')">✏️ Editar</button>
                <button class="btn-delete" onclick="confirmDelete('${moto.id}')">🗑️ Eliminar</button>
            </div>
        </div>
    `).join('');
    
    // Actualizar contador
    const totalCount = document.getElementById('totalCount');
    if (totalCount) {
        totalCount.textContent = allMototaxis.length;
    }
}

// ============ FUNCIONES GLOBALES PARA LOS BOTONES ============
window.viewDetails = (id) => {
    const moto = allMototaxis.find(m => m.id === id);
    if (!moto) return;
    
    const modal = document.getElementById('detailsModal');
    const modalBody = document.getElementById('modalBody');
    
    modalBody.innerHTML = `
        <h3 style="margin-bottom: 1rem; color: #c7d2fe;">📋 Detalles completos</h3>
        <div style="background: rgba(255,255,255,0.1); padding: 1.5rem; border-radius: 1rem;">
            <p style="margin: 0.5rem 0;"><strong>🚀 Matrícula oficial:</strong> <span style="color: #ffd700;">${moto.matricula || 'N/A'}</span></p>
            <p style="margin: 0.5rem 0;"><strong>👤 Propietario:</strong> ${moto.nombrePropietario || 'N/A'}</p>
            <p style="margin: 0.5rem 0;"><strong>🆔 DPI:</strong> ${moto.dpi || 'N/A'}</p>
            <p style="margin: 0.5rem 0;"><strong>🏠 Domicilio:</strong> ${moto.domicilio || 'N/A'}</p>
            <p style="margin: 0.5rem 0;"><strong>🏍️ Modelo:</strong> ${moto.modelo || 'N/A'}</p>
            <p style="margin: 0.5rem 0;"><strong>🎨 Color:</strong> ${moto.color || 'N/A'}</p>
            <p style="margin: 0.5rem 0;"><strong>🛡️ Seguro de vida:</strong> ${moto.seguroVida || 'N/A'}</p>
            <p style="margin: 0.5rem 0;"><strong>📍 Municipio:</strong> ${moto.municipioNombre || 'N/A'} (${moto.municipioId || 'N/A'})</p>
            <p style="margin: 0.5rem 0;"><strong>📅 Fecha de registro:</strong> ${moto.fecha ? new Date(moto.fecha.toDate()).toLocaleString('es-GT') : 'N/A'}</p>
        </div>
    `;
    
    modal.classList.remove('hidden');
};

window.editMototaxiFromGlobal = (id) => {
    const moto = allMototaxis.find(m => m.id === id);
    if (moto) editMototaxi(moto);
};

window.confirmDelete = (id) => {
    currentDeleteId = id;
    const moto = allMototaxis.find(m => m.id === id);
    const deleteInfo = document.getElementById('deleteInfo');
    deleteInfo.innerHTML = `¿Estás seguro de eliminar el mototaxi con matrícula <strong>${moto?.matricula}</strong>?<br>Propietario: ${moto?.nombrePropietario}`;
    document.getElementById('deleteModal').classList.remove('hidden');
};

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.add('hidden');
    currentDeleteId = null;
}

// ============ ESCUCHAR CAMBIOS EN TIEMPO REAL ============
function listenToMototaxis() {
    const container = document.getElementById('mototaxiList');
    if (container) {
        container.innerHTML = `
            <div class="loading-skeleton">
                <div class="skeleton-card"></div>
                <div class="skeleton-card"></div>
                <div class="skeleton-card"></div>
            </div>
        `;
    }
    
    onSnapshot(q, (snapshot) => {
        allMototaxis = [];
        snapshot.forEach(doc => {
            allMototaxis.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log(`📊 Datos cargados: ${allMototaxis.length} mototaxis encontrados`);
        
        const searchText = document.getElementById('searchInput')?.value || '';
        renderList(searchText);
    }, (error) => {
        console.error("❌ Error al cargar datos:", error);
        const container = document.getElementById('mototaxiList');
        if (container) {
            container.innerHTML = `
                <div style="text-align: center; padding: 2rem; background: rgba(239, 68, 68, 0.1); border-radius: 1rem;">
                    <span style="font-size: 3rem;">⚠️</span>
                    <p>Error al conectar con Firebase</p>
                    <small>${error.message}</small>
                    <br><br>
                    <button onclick="location.reload()" style="background: #667eea; border: none; padding: 0.5rem 1rem; border-radius: 0.5rem; color: white; cursor: pointer;">Reintentar</button>
                </div>
            `;
        }
        showToast("Error al conectar con la base de datos", true);
    });
}

// ============ INICIALIZAR EVENTOS ============
document.addEventListener('DOMContentLoaded', () => {
    // Cerrar modales
    const closeButtons = document.querySelectorAll('.modal-close');
    closeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('deleteModal')?.classList.add('hidden');
            document.getElementById('detailsModal')?.classList.add('hidden');
        });
    });
    
    // Cerrar modal al hacer clic fuera
    const modals = document.getElementById('deleteModal');
    if (modals) {
        modals.addEventListener('click', (e) => {
            if (e.target === modals) closeDeleteModal();
        });
    }
    
    const detailsModal = document.getElementById('detailsModal');
    if (detailsModal) {
        detailsModal.addEventListener('click', (e) => {
            if (e.target === detailsModal) detailsModal.classList.add('hidden');
        });
    }
    
    // Botón cancelar edición
    document.getElementById('cancelEditBtn')?.addEventListener('click', resetForm);
    
    // Botón confirmar eliminar
    document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
        if (currentDeleteId) {
            await deleteMototaxi(currentDeleteId);
        }
    });
    
    // Botón cancelar eliminar
    document.getElementById('cancelDeleteBtn')?.addEventListener('click', closeDeleteModal);
    
    // Búsqueda
    document.getElementById('searchInput')?.addEventListener('input', (e) => {
        renderList(e.target.value);
    });
    
    // Botón refresh
    document.getElementById('refreshBtn')?.addEventListener('click', () => {
        renderList(document.getElementById('searchInput')?.value || '');
        showToast("✅ Lista actualizada");
    });
    
    // Envío del formulario (CREATE/UPDATE)
    document.getElementById('mototaxiForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const editId = document.getElementById('editId').value;
        const nombrePropietario = document.getElementById('nombrePropietario').value.trim();
        const dpi = document.getElementById('dpi').value.trim();
        const domicilio = document.getElementById('domicilio').value.trim();
        const modelo = document.getElementById('modelo').value;
        const color = document.getElementById('color').value;
        const seguroVida = document.getElementById('seguroVida').value.trim();
        const municipioId = document.getElementById('municipio').value;
        const municipioSelect = document.getElementById('municipio');
        const municipioNombre = municipioSelect?.options[municipioSelect.selectedIndex]?.text;
        
        // Validaciones
        if (!nombrePropietario || !dpi || !domicilio || !modelo || !color || !seguroVida || !municipioId) {
            showToast("❌ Todos los campos son obligatorios", true);
            return;
        }
        
        if (!/^\d{13}$/.test(dpi)) {
            showToast("❌ El DPI debe contener exactamente 13 dígitos numéricos", true);
            return;
        }
        
        const btn = document.querySelector('.btn-primary');
        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span>⏳ Procesando...</span>';
        
        const data = {
            nombrePropietario,
            dpi,
            domicilio,
            modelo,
            color,
            seguroVida,
            municipioId,
            municipioNombre
        };
        
        await saveMototaxi(data, editId || null);
        
        btn.disabled = false;
        btn.innerHTML = originalText;
    });
    
    // Iniciar listener
    listenToMototaxis();
    
    console.log("🚀 CRUD Sistema iniciado correctamente - Firebase: registro-spl");
    console.log("📋 Operaciones disponibles: Crear, Leer, Actualizar, Eliminar");
});