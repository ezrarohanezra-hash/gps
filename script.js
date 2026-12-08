
        (() => {
            'use strict';

            // ==========================================
            // 1. STATE & STORAGE MANAGEMENT
            // ==========================================
            const STORAGE_KEY = 'geoCollectorProData';

            const state = {
                currentPosition: null, // { lat, lng, accuracy, altitude }
                records: JSON.parse(localStorage.getItem(STORAGE_KEY)) || [],
                searchQuery: ''
            };

            const saveRecords = () => {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(state.records));
            };

            // ==========================================
            // 2. DOM ELEMENTS CACHE
            // ==========================================
            const dom = {
                btnGetLocation: document.getElementById('btn-get-location'),
                btnGetLocationText: document.getElementById('btn-get-location-text'),
                iconGps: document.getElementById('icon-gps'),
                btnCenterMap: document.getElementById('btn-center-map'),
                accuracyBadge: document.getElementById('accuracy-badge'),
                accuracyValue: document.getElementById('accuracy-value'),
                latDisplay: document.getElementById('lat-display'),
                lngDisplay: document.getElementById('lng-display'),
                geoForm: document.getElementById('geo-form'),
                locationName: document.getElementById('location-name'),
                locationCategory: document.getElementById('location-category'),
                locationNotes: document.getElementById('location-notes'),
                dataList: document.getElementById('data-list'),
                dataCount: document.getElementById('data-count'),
                searchInput: document.getElementById('search-input'),
                btnExportCsv: document.getElementById('btn-export-csv'),
                btnExportGeojson: document.getElementById('btn-export-geojson'),
                btnClearAll: document.getElementById('btn-clear-all'),
                toastContainer: document.getElementById('toast-container'),
                confirmModal: document.getElementById('confirm-modal'),
                btnModalCancel: document.getElementById('btn-modal-cancel'),
                btnModalConfirm: document.getElementById('btn-modal-confirm'),
                editModal: document.getElementById('edit-modal'),
                editForm: document.getElementById('edit-form'),
                editId: document.getElementById('edit-id'),
                editName: document.getElementById('edit-name'),
                editCategory: document.getElementById('edit-category'),
                editNotes: document.getElementById('edit-notes'),
                btnEditCancel: document.getElementById('btn-edit-cancel')
            };

            // ==========================================
            // 3. MAP MODULE (LEAFLET.JS)
            // ==========================================
            const MapManager = {
                map: null,
                currentMarker: null,
                accuracyCircle: null,
                savedMarkersLayer: null,

                init() {
                    // Default view: Indonesia tengah
                    this.map = L.map('map', { zoomControl: false }).setView([-2.5489, 118.0149], 4);
                    
                    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                        attribution: '&copy; OpenStreetMap',
                        maxZoom: 19
                    }).addTo(this.map);

                    this.savedMarkersLayer = L.layerGroup().addTo(this.map);
                    this.renderSavedMarkers();
                },

                updateCurrentLocation(lat, lng, accuracy) {
                    const latLng = [lat, lng];
                    this.map.setView(latLng, 17);

                    if (this.currentMarker) {
                        this.currentMarker.setLatLng(latLng);
                    } else {
                        this.currentMarker = L.marker(latLng).addTo(this.map)
                            .bindPopup('<b>Posisi Anda Saat Ini</b>').openPopup();
                    }

                    if (this.accuracyCircle) {
                        this.accuracyCircle.setLatLng(latLng).setRadius(accuracy);
                    } else {
                        this.accuracyCircle = L.circle(latLng, {
                            radius: accuracy,
                            color: '#2563eb',
                            fillColor: '#3b82f6',
                            fillOpacity: 0.15,
                            weight: 1
                        }).addTo(this.map);
                    }

                    dom.btnCenterMap.classList.remove('hidden');
                },

                renderSavedMarkers() {
                    this.savedMarkersLayer.clearLayers();
                    const bounds = [];

                    state.records.forEach(item => {
                        const marker = L.circleMarker([item.lat, item.lng], {
                            radius: 7,
                            fillColor: '#10b981',
                            color: '#ffffff',
                            weight: 2,
                            opacity: 1,
                            fillOpacity: 0.9
                        }).bindPopup(`
                            <div class="text-xs">
                                <strong class="text-slate-800">${escapeHTML(item.name)}</strong><br>
                                <span class="text-slate-500">${escapeHTML(item.category)}</span>
                            </div>
                        `);
                        this.savedMarkersLayer.addLayer(marker);
                        bounds.push([item.lat, item.lng]);
                    });

                    // Jika belum ada posisi GPS aktif tapi ada data tersimpan, fokuskan peta ke data
                    if (!state.currentPosition && bounds.length > 0) {
                        this.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
                    }
                },

                focusPoint(lat, lng) {
                    this.map.setView([lat, lng], 18);
                }
            };

            // ==========================================
            // 4. UTILITIES
            // ==========================================
            const escapeHTML = (str) => {
                if (!str) return '';
                return str.replace(/[&<>'"]/g, tag => ({
                    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
                }[tag]));
            };

            const showToast = (message, type = 'info') => {
                const toast = document.createElement('div');
                const styles = {
                    success: 'bg-emerald-600 text-white',
                    error: 'bg-rose-600 text-white',
                    info: 'bg-slate-800 text-white'
                };

                toast.className = `${styles[type] || styles.info} px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 transform -translate-y-4 opacity-0 transition-all duration-300 text-xs font-medium`;
                toast.textContent = message;

                dom.toastContainer.appendChild(toast);
                requestAnimationFrame(() => toast.classList.remove('-translate-y-4', 'opacity-0'));

                setTimeout(() => {
                    toast.classList.add('-translate-y-4', 'opacity-0');
                    setTimeout(() => toast.remove(), 300);
                }, 3000);
            };

            const toggleModal = (modalEl, show) => {
                const dialog = modalEl.querySelector('div');
                if (show) {
                    modalEl.classList.remove('hidden');
                    setTimeout(() => {
                        modalEl.classList.remove('opacity-0');
                        dialog.classList.remove('scale-95');
                    }, 10);
                } else {
                    modalEl.classList.add('opacity-0');
                    dialog.classList.add('scale-95');
                    setTimeout(() => modalEl.classList.add('hidden'), 200);
                }
            };

            const downloadFile = (content, filename, mimeType) => {
                const blob = new Blob([content], { type: mimeType });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            };

            // ==========================================
            // 5. CORE FEATURES
            // ==========================================
            const fetchGPSLocation = () => {
                if (!navigator.geolocation) {
                    showToast('Browser tidak mendukung Geolocation.', 'error');
                    return;
                }

                dom.btnGetLocation.disabled = true;
                dom.btnGetLocation.classList.add('opacity-70', 'cursor-not-allowed');
                dom.iconGps.classList.add('animate-spin');
                dom.btnGetLocationText.textContent = 'Mencari sinyal satelit...';

                navigator.geolocation.getCurrentPosition(
                    ({ coords }) => {
                        state.currentPosition = {
                            lat: coords.latitude,
                            lng: coords.longitude,
                            accuracy: Math.round(coords.accuracy),
                            altitude: coords.altitude ? Math.round(coords.altitude) : null
                        };

                        dom.latDisplay.value = state.currentPosition.lat.toFixed(7);
                        dom.lngDisplay.value = state.currentPosition.lng.toFixed(7);

                        // Update Badge Akurasi
                        dom.accuracyBadge.classList.remove('hidden');
                        dom.accuracyBadge.classList.add('flex');
                        dom.accuracyValue.textContent = `± ${state.currentPosition.accuracy} m`;

                        MapManager.updateCurrentLocation(
                            state.currentPosition.lat,
                            state.currentPosition.lng,
                            state.currentPosition.accuracy
                        );

                        showToast('Koordinat GPS terkunci!', 'success');
                        resetGPSButton();
                    },
                    (error) => {
                        const errorMessages = {
                            1: 'Izin lokasi ditolak.',
                            2: 'Sinyal GPS tidak tersedia.',
                            3: 'Waktu pencarian GPS habis.'
                        };
                        showToast(errorMessages[error.code] || 'Gagal mengambil lokasi.', 'error');
                        resetGPSButton();
                    },
                    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
                );
            };

            const resetGPSButton = () => {
                dom.btnGetLocation.disabled = false;
                dom.btnGetLocation.classList.remove('opacity-70', 'cursor-not-allowed');
                dom.iconGps.classList.remove('animate-spin');
                dom.btnGetLocationText.textContent = 'Perbarui Koordinat GPS';
            };

            const handleSaveRecord = (e) => {
                e.preventDefault();

                if (!state.currentPosition) {
                    showToast('Ambil koordinat GPS terlebih dahulu!', 'error');
                    return;
                }

                const name = dom.locationName.value.trim() || `Titik-${String(state.records.length + 1).padStart(3, '0')}`;
                
                const newRecord = {
                    id: Date.now(),
                    name,
                    category: dom.locationCategory.value,
                    notes: dom.locationNotes.value.trim(),
                    lat: state.currentPosition.lat,
                    lng: state.currentPosition.lng,
                    accuracy: state.currentPosition.accuracy,
                    altitude: state.currentPosition.altitude,
                    timestamp: new Date().toISOString()
                };

                state.records.push(newRecord);
                saveRecords();
                renderRecords();
                MapManager.renderSavedMarkers();

                // Reset Form
                dom.locationName.value = '';
                dom.locationNotes.value = '';
                showToast(`"${name}" berhasil disimpan!`, 'success');
            };

            const renderRecords = () => {
                const query = state.searchQuery.toLowerCase();
                const filtered = state.records.filter(item =>
                    item.name.toLowerCase().includes(query) ||
                    item.category.toLowerCase().includes(query) ||
                    (item.notes && item.notes.toLowerCase().includes(query))
                );

                dom.dataCount.textContent = filtered.length;
                dom.dataList.innerHTML = '';

                if (filtered.length === 0) {
                    dom.dataList.innerHTML = `
                        <div class="text-center py-8 bg-white/50 rounded-2xl border border-dashed border-slate-200">
                            <p class="text-xs text-slate-400">Belum ada data titik yang sesuai.</p>
                        </div>
                    `;
                    return;
                }

                const categoryColors = {
                    'Umum': 'bg-slate-100 text-slate-600',
                    'Infrastruktur': 'bg-amber-100 text-amber-700',
                    'Fasilitas': 'bg-blue-100 text-blue-700',
                    'Batas Lahan': 'bg-purple-100 text-purple-700',
                    'Vegetasi': 'bg-emerald-100 text-emerald-700'
                };

                [...filtered].reverse().forEach(item => {
                    const date = new Date(item.timestamp);
                    const timeStr = date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) + ' • ' +
                                    date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                    const badgeStyle = categoryColors[item.category] || categoryColors['Umum'];

                    const card = document.createElement('div');
                    card.className = 'p-3.5 bg-white/90 border border-slate-200/80 rounded-2xl hover:shadow-md transition-all flex justify-between items-start gap-2';
                    card.innerHTML = `
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-2">
                                <h3 class="font-bold text-slate-800 text-sm truncate">${escapeHTML(item.name)}</h3>
                                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${badgeStyle}">${escapeHTML(item.category)}</span>
                            </div>
                            ${item.notes ? `<p class="text-xs text-slate-500 mt-0.5 truncate">${escapeHTML(item.notes)}</p>` : ''}
                            <div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-code text-slate-600">
                                <span class="bg-slate-100 px-1.5 py-0.5 rounded">${item.lat.toFixed(6)}, ${item.lng.toFixed(6)}</span>
                                <span class="text-[10px] text-slate-400">±${item.accuracy || '-'}m</span>
                            </div>
                            <div class="mt-1 text-[10px] text-slate-400">${timeStr}</div>
                        </div>
                        <div class="flex flex-col gap-1 flex-shrink-0">
                            <button data-action="focus" data-lat="${item.lat}" data-lng="${item.lng}" title="Lihat di Peta"
                                class="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition">
                                <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                            </button>
                            <button data-action="copy" data-coords="${item.lat}, ${item.lng}" title="Salin Koordinat"
                                class="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg transition">
                                <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                            </button>
                            <button data-action="edit" data-id="${item.id}" title="Edit Data"
                                class="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition">
                                <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                            </button>
                            <button data-action="delete" data-id="${item.id}" title="Hapus Titik"
                                class="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition">
                                <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                            </button>
                        </div>
                    `;
                    dom.dataList.appendChild(card);
                });
            };

            const exportToCSV = () => {
                if (state.records.length === 0) {
                    showToast('Belum ada data untuk diekspor.', 'error');
                    return;
                }

                const headers = ['Nama', 'Kategori', 'Catatan', 'Latitude', 'Longitude', 'Akurasi_Meter', 'Waktu_ISO'];
                const rows = state.records.map(item => [
                    `"${item.name.replace(/"/g, '""')}"`,
                    `"${item.category}"`,
                    `"${(item.notes || '').replace(/"/g, '""')}"`,
                    item.lat,
                    item.lng,
                    item.accuracy || '',
                    item.timestamp
                ].join(','));

                const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
                downloadFile(csvContent, `GeoCollector_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
                showToast('File CSV berhasil diunduh!', 'success');
            };

            const exportToGeoJSON = () => {
                if (state.records.length === 0) {
                    showToast('Belum ada data untuk diekspor.', 'error');
                    return;
                }

                const geojson = {
                    type: 'FeatureCollection',
                    features: state.records.map(item => ({
                        type: 'Feature',
                        geometry: {
                            type: 'Point',
                            coordinates: [item.lng, item.lat] // Standar GeoJSON: [Longitude, Latitude]
                        },
                        properties: {
                            id: item.id,
                            nama: item.name,
                            kategori: item.category,
                            catatan: item.notes || '',
                            akurasi_m: item.accuracy || null,
                            waktu: item.timestamp
                        }
                    }))
                };

                downloadFile(JSON.stringify(geojson, null, 2), `GeoCollector_${Date.now()}.geojson`, 'application/geo+json');
                showToast('File GeoJSON siap untuk QGIS!', 'success');
            };

            // ==========================================
            // 6. EVENT LISTENERS (EVENT DELEGATION)
            // ==========================================
            const bindEvents = () => {
                dom.btnGetLocation.addEventListener('click', fetchGPSLocation);
                dom.geoForm.addEventListener('submit', handleSaveRecord);

                dom.btnCenterMap.addEventListener('click', () => {
                    if (state.currentPosition) {
                        MapManager.focusPoint(state.currentPosition.lat, state.currentPosition.lng);
                    }
                });

                dom.searchInput.addEventListener('input', (e) => {
                    state.searchQuery = e.target.value;
                    renderRecords();
                });

                // Event Delegation pada List Item
                dom.dataList.addEventListener('click', (e) => {
                    const btn = e.target.closest('button[data-action]');
                    if (!btn) return;

                    const action = btn.dataset.action;

                    if (action === 'focus') {
                        MapManager.focusPoint(parseFloat(btn.dataset.lat), parseFloat(btn.dataset.lng));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else if (action === 'copy') {
                        navigator.clipboard.writeText(btn.dataset.coords);
                        showToast('Koordinat disalin ke clipboard!', 'info');
                    } else if (action === 'edit') {
                        const item = state.records.find(r => r.id === Number(btn.dataset.id));
                        if (item) {
                            dom.editId.value = item.id;
                            dom.editName.value = item.name;
                            dom.editCategory.value = item.category;
                            dom.editNotes.value = item.notes || '';
                            toggleModal(dom.editModal, true);
                        }
                    } else if (action === 'delete') {
                        state.records = state.records.filter(r => r.id !== Number(btn.dataset.id));
                        saveRecords();
                        renderRecords();
                        MapManager.renderSavedMarkers();
                        showToast('Titik koordinat dihapus.', 'info');
                    }
                });

                // Submit Form Edit
                dom.editForm.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const id = Number(dom.editId.value);
                    const index = state.records.findIndex(r => r.id === id);

                    if (index !== -1) {
                        state.records[index].name = dom.editName.value.trim();
                        state.records[index].category = dom.editCategory.value;
                        state.records[index].notes = dom.editNotes.value.trim();
                        saveRecords();
                        renderRecords();
                        MapManager.renderSavedMarkers();
                        toggleModal(dom.editModal, false);
                        showToast('Perubahan disimpan!', 'success');
                    }
                });

                dom.btnEditCancel.addEventListener('click', () => toggleModal(dom.editModal, false));

                // Export & Clear All
                dom.btnExportCsv.addEventListener('click', exportToCSV);
                dom.btnExportGeojson.addEventListener('click', exportToGeoJSON);

                dom.btnClearAll.addEventListener('click', () => {
                    if (state.records.length === 0) {
                        showToast('Tidak ada data untuk dihapus.', 'info');
                        return;
                    }
                    toggleModal(dom.confirmModal, true);
                });

                dom.btnModalCancel.addEventListener('click', () => toggleModal(dom.confirmModal, false));
                dom.btnModalConfirm.addEventListener('click', () => {
                    state.records = [];
                    saveRecords();
                    renderRecords();
                    MapManager.renderSavedMarkers();
                    toggleModal(dom.confirmModal, false);
                    showToast('Semua data berhasil dibersihkan!', 'success');
                });
            };

            // ==========================================
            // 7. INITIALIZATION
            // ==========================================
            document.addEventListener('DOMContentLoaded', () => {
                MapManager.init();
                renderRecords();
                bindEvents();
            });
        })();
