import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { BackPillLink } from '../../Components/NavArrow';

const MENU_VIEW_KEY = 'fooddash_menu_view';

export default function Menu({ items = [] }) {
    const [showAddForm, setShowAddForm] = useState(false);
    const [filter, setFilter] = useState('all');
    const [viewMode, setViewMode] = useState(() => {
        const saved = localStorage.getItem(MENU_VIEW_KEY);
        return saved === 'list' || saved === 'grid' ? saved : 'grid';
    });

    // Add state
    const [addName, setAddName] = useState('');
    const [addPrice, setAddPrice] = useState('');
    const [addDesc, setAddDesc] = useState('');
    const [addFile, setAddFile] = useState(null);
    const [addPreview, setAddPreview] = useState('');
    const [submittingAdd, setSubmittingAdd] = useState(false);

    // Edit modal state
    const [editingItem, setEditingItem] = useState(null);
    const [editName, setEditName] = useState('');
    const [editPrice, setEditPrice] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [editFile, setEditFile] = useState(null);
    const [editPreview, setEditPreview] = useState('');
    const [submittingEdit, setSubmittingEdit] = useState(false);

    // Delete modal state
    const [deletingItem, setDeletingItem] = useState(null);

    const changeViewMode = (mode) => {
        setViewMode(mode);
        try {
            localStorage.setItem(MENU_VIEW_KEY, mode);
        } catch {
            // ignore
        }
    };

    const handleFileSelect = (file, setFile, setPreview) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            alert('File is too large. Max 5MB.');
            return;
        }
        if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
            alert('Invalid file type. Use JPG, PNG, or WebP.');
            return;
        }
        setFile(file);
        const reader = new FileReader();
        reader.onload = (ev) => setPreview(ev.target.result);
        reader.readAsDataURL(file);
    };

    const submitAdd = (e) => {
        e.preventDefault();
        if (submittingAdd) return;
        setSubmittingAdd(true);

        const fd = new FormData();
        fd.append('name', addName);
        fd.append('price', addPrice);
        if (addDesc) fd.append('description', addDesc);
        if (addFile) fd.append('image', addFile);

        router.post('/restaurant/menu-items', fd, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setAddName('');
                setAddPrice('');
                setAddDesc('');
                setAddFile(null);
                setAddPreview('');
                setShowAddForm(false);
            },
            onFinish: () => setSubmittingAdd(false),
        });
    };

    const openEdit = (item) => {
        setEditingItem(item);
        setEditName(item.name);
        setEditPrice(String(item.price));
        setEditDesc(item.description || '');
        setEditFile(null);
        setEditPreview('');
    };

    const submitEdit = (e) => {
        e.preventDefault();
        if (!editingItem || submittingEdit) return;
        setSubmittingEdit(true);

        const fd = new FormData();
        fd.append('_method', 'PUT');
        fd.append('name', editName);
        fd.append('price', editPrice);
        fd.append('description', editDesc || '');
        if (editFile) fd.append('image', editFile);

        router.post(`/restaurant/menu-items/${editingItem.id}`, fd, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setEditingItem(null),
            onFinish: () => setSubmittingEdit(false),
        });
    };

    const toggleAvail = (id) => {
        router.patch(`/restaurant/menu-items/${id}/toggle`, {}, { preserveScroll: true });
    };

    const confirmDelete = () => {
        if (!deletingItem) return;
        router.delete(`/restaurant/menu-items/${deletingItem.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeletingItem(null),
        });
    };

    const filteredItems = items.filter((item) => {
        if (filter === 'available') return item.is_available;
        if (filter === 'unavailable') return !item.is_available;
        return true;
    });

    const availableCount = items.filter((i) => i.is_available).length;
    const withPhotosCount = items.filter((i) => !!i.image_path).length;

    return (
        <AppLayout title="Manage Menu">
            <div className="max-w-6xl mx-auto space-y-5">
                {/* HERO HEADER */}
                <div className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-orange-500 to-orange-600 rounded-2xl shadow-xl text-white p-6">
                    <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                            <BackPillLink href="/restaurant/dashboard" label="" onLight />
                            <div>
                                <p className="text-xs text-white/70 uppercase font-medium">Restaurant</p>
                                <h1 className="text-xl font-bold leading-tight">Menu Items</h1>
                            </div>
                        </div>
                        <span className="bg-white/15 rounded-full px-3.5 py-1.5 text-xs font-bold uppercase">
                            {items.length} Items
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-5 border-t border-white/20 mt-5">
                        <div>
                            <p className="text-[10px] text-white/70 uppercase font-medium">Total</p>
                            <p className="text-xl font-bold mt-1">{items.length}</p>
                        </div>
                        <div className="border-l border-white/20 pl-3">
                            <p className="text-[10px] text-white/70 uppercase font-medium">Available</p>
                            <p className="text-xl font-bold mt-1">{availableCount}</p>
                        </div>
                        <div className="border-l border-white/20 pl-3">
                            <p className="text-[10px] text-white/70 uppercase font-medium">With Photos</p>
                            <p className="text-xl font-bold mt-1">{withPhotosCount}</p>
                        </div>
                    </div>
                </div>

                {/* ADD NEW ITEM */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden">
                    <button
                        type="button"
                        onClick={() => setShowAddForm((v) => !v)}
                        className="w-full flex items-center justify-between px-6 py-4 hover:bg-neutral-50 dark:hover:bg-[#0a0a0a] transition"
                    >
                        <div className="flex items-center gap-3 text-left">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white font-bold">
                                +
                            </div>
                            <div>
                                <p className="font-bold text-neutral-900 dark:text-white">Add New Item</p>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                    Idagdag ang bagong menu item kasama ang larawan
                                </p>
                            </div>
                        </div>
                        <span className="text-neutral-400">{showAddForm ? '▲' : '▼'}</span>
                    </button>

                    {showAddForm && (
                        <form
                            onSubmit={submitAdd}
                            className="p-6 border-t border-neutral-100 dark:border-[#262626] space-y-5"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                                        Item Name <span className="text-orange-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={addName}
                                        onChange={(e) => setAddName(e.target.value)}
                                        placeholder="e.g. Pepperoni Pizza"
                                        required
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] dark:text-white rounded-xl px-3 py-2.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                                        Price (₱) <span className="text-orange-500">*</span>
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={addPrice}
                                        onChange={(e) => setAddPrice(e.target.value)}
                                        placeholder="0.00"
                                        required
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] dark:text-white rounded-xl px-3 py-2.5 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                                    Description (optional)
                                </label>
                                <textarea
                                    rows={2}
                                    value={addDesc}
                                    onChange={(e) => setAddDesc(e.target.value)}
                                    placeholder="Ilarawan ang item..."
                                    className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] dark:text-white rounded-xl px-3 py-2.5 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block cursor-pointer">
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/jpg,image/png,image/webp"
                                        onChange={(e) => handleFileSelect(e.target.files[0], setAddFile, setAddPreview)}
                                        className="hidden"
                                    />
                                    <div className="border-2 border-dashed border-neutral-300 dark:border-[#262626] rounded-xl p-6 text-center hover:border-orange-500 transition">
                                        {addPreview ? (
                                            <div className="flex flex-col items-center">
                                                <img
                                                    src={addPreview}
                                                    alt="Preview"
                                                    className="w-32 h-32 rounded-xl object-cover shadow-md"
                                                />
                                                <p className="text-xs text-orange-600 font-semibold mt-2">
                                                    Click to change
                                                </p>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-neutral-600 dark:text-neutral-400">
                                                <span className="text-orange-600 font-bold">Click to upload</span> photo
                                                (JPG, PNG, WebP · Max 5MB)
                                            </p>
                                        )}
                                    </div>
                                </label>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={submittingAdd}
                                    className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm shadow-md disabled:opacity-50"
                                >
                                    {submittingAdd ? 'Adding...' : '✓ Add Item'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowAddForm(false)}
                                    className="border border-neutral-300 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#262626] px-6 py-2.5 rounded-xl font-semibold text-sm transition"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}
                </div>

                {/* FILTER & VIEW TOGGLE BAR */}
                {items.length > 0 && (
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-4 flex items-center justify-between flex-wrap gap-3">
                        <div>
                            <h2 className="font-bold text-neutral-900 dark:text-white">All Items</h2>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">{filteredItems.length} showing</p>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1 bg-neutral-100 dark:bg-[#0a0a0a] rounded-lg p-1 border border-neutral-200 dark:border-[#262626]">
                                {['all', 'available', 'unavailable'].map((f) => (
                                    <button
                                        key={f}
                                        type="button"
                                        onClick={() => setFilter(f)}
                                        className={`px-3 py-1.5 rounded-md text-xs font-bold capitalize transition ${
                                            filter === f
                                                ? 'bg-orange-500 text-white shadow-sm'
                                                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                                        }`}
                                    >
                                        {f}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1 bg-neutral-200 dark:bg-[#0a0a0a] rounded-lg p-1 border border-neutral-200 dark:border-[#262626]">
                                <button
                                    type="button"
                                    onClick={() => changeViewMode('grid')}
                                    title="Grid view"
                                    className={`px-2.5 py-1.5 rounded-md text-xs font-bold ${
                                        viewMode === 'grid'
                                            ? 'bg-orange-500 text-white'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                                    }`}
                                >
                                    Grid
                                </button>
                                <button
                                    type="button"
                                    onClick={() => changeViewMode('list')}
                                    title="List view"
                                    className={`px-2.5 py-1.5 rounded-md text-xs font-bold ${
                                        viewMode === 'list'
                                            ? 'bg-orange-500 text-white'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                                    }`}
                                >
                                    List
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ITEMS GRID OR LIST */}
                {filteredItems.length === 0 ? (
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-12 text-center">
                        <p className="font-semibold text-neutral-900 dark:text-white">No menu items found</p>
                        <button
                            type="button"
                            onClick={() => setShowAddForm(true)}
                            className="mt-4 bg-orange-500 text-white px-6 py-2.5 rounded-xl font-semibold text-sm"
                        >
                            + Add First Item
                        </button>
                    </div>
                ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                        {filteredItems.map((item) => (
                            <div
                                key={item.id}
                                className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden flex flex-col group hover:shadow-lg transition"
                            >
                                <div className="relative aspect-square bg-neutral-100 dark:bg-[#0a0a0a] overflow-hidden">
                                    {item.image_url ? (
                                        <img
                                            src={item.image_url}
                                            alt={item.name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-neutral-300 dark:text-neutral-600">
                                            <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                            </svg>
                                        </div>
                                    )}
                                    <span
                                        className={`absolute top-2 left-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shadow-sm ${
                                            item.is_available
                                                ? 'bg-white/95 dark:bg-neutral-900/95 text-orange-600 dark:text-orange-400'
                                                : 'bg-white/95 dark:bg-neutral-900/95 text-neutral-600 dark:text-neutral-300'
                                        }`}
                                    >
                                        {item.is_available ? 'Available' : 'Unavailable'}
                                    </span>
                                </div>
                                <div className="p-3.5 flex-1 flex flex-col">
                                    <h3 className="font-bold text-sm text-neutral-900 dark:text-white line-clamp-1">
                                        {item.name}
                                    </h3>
                                    {item.description && (
                                        <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 mt-1">{item.description}</p>
                                    )}
                                    <p className="text-sm font-bold text-orange-500 mt-auto pt-2">
                                        ₱{Number(item.price).toFixed(2)}
                                    </p>
                                    <div className="flex gap-1.5 mt-3">
                                        <button
                                            type="button"
                                            onClick={() => toggleAvail(item.id)}
                                            className="flex-1 text-[11px] font-semibold py-1.5 rounded-lg border border-neutral-200 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:border-orange-400"
                                        >
                                            {item.is_available ? 'Disable' : 'Enable'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEdit(item)}
                                            className="px-2.5 text-[11px] font-semibold py-1.5 rounded-lg bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-[#333]"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeletingItem(item)}
                                            className="px-2.5 text-[11px] font-semibold py-1.5 rounded-lg text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40"
                                        >
                                            Del
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filteredItems.map((item) => (
                            <div
                                key={item.id}
                                className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-3 flex items-center gap-4"
                            >
                                {item.image_url ? (
                                    <img
                                        src={item.image_url}
                                        alt={item.name}
                                        className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                                    />
                                ) : (
                                    <div className="w-16 h-16 rounded-xl bg-neutral-100 dark:bg-[#0a0a0a] flex items-center justify-center flex-shrink-0 text-neutral-400">
                                        <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                        </svg>
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                                            {item.name}
                                        </h3>
                                        <span
                                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                                item.is_available
                                                    ? 'bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300'
                                                    : 'bg-neutral-200 dark:bg-[#262626] text-neutral-600 dark:text-neutral-300'
                                            }`}
                                        >
                                            {item.is_available ? 'Available' : 'Unavailable'}
                                        </span>
                                    </div>
                                    <p className="text-sm font-bold text-orange-500 mt-0.5">
                                        ₱{Number(item.price).toFixed(2)}
                                    </p>
                                </div>
                                <div className="flex gap-1.5 flex-shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => toggleAvail(item.id)}
                                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:border-orange-400"
                                    >
                                        {item.is_available ? 'Disable' : 'Enable'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openEdit(item)}
                                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-[#333]"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeletingItem(item)}
                                        className="px-3 py-1.5 text-xs font-semibold rounded-lg text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* EDIT MODAL */}
                {editingItem && (
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                        onClick={() => setEditingItem(null)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-[#141414] rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-neutral-200 dark:border-[#262626]"
                        >
                            <div className="px-6 py-4 border-b border-neutral-200 dark:border-[#262626] flex items-center justify-between">
                                <h3 className="font-bold text-neutral-900 dark:text-white">Edit Menu Item</h3>
                                <button
                                    type="button"
                                    onClick={() => setEditingItem(null)}
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#262626] transition"
                                    aria-label="Close modal"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                            <form onSubmit={submitEdit} className="p-6 space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Item Name</label>
                                    <input
                                        type="text"
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        required
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Price (₱)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={editPrice}
                                        onChange={(e) => setEditPrice(e.target.value)}
                                        required
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Description</label>
                                    <textarea
                                        rows={3}
                                        value={editDesc}
                                        onChange={(e) => setEditDesc(e.target.value)}
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block cursor-pointer">
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/jpg,image/png,image/webp"
                                            onChange={(e) =>
                                                handleFileSelect(e.target.files[0], setEditFile, setEditPreview)
                                            }
                                            className="hidden"
                                        />
                                        <div className="border-2 border-dashed border-neutral-300 dark:border-[#262626] rounded-xl p-4 text-center">
                                            {editPreview || editingItem.image_url ? (
                                                <img
                                                    src={editPreview || editingItem.image_url}
                                                    alt="Preview"
                                                    className="w-24 h-24 rounded-xl object-cover mx-auto"
                                                />
                                            ) : (
                                                <span className="text-xs text-orange-600 font-bold">
                                                    Click to upload replacement photo
                                                </span>
                                            )}
                                        </div>
                                    </label>
                                </div>
                                <div className="flex gap-2 pt-2">
                                    <button
                                        type="submit"
                                        disabled={submittingEdit}
                                        className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl font-semibold text-sm"
                                    >
                                        {submittingEdit ? 'Saving...' : 'Save Changes'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditingItem(null)}
                                        className="px-6 py-2.5 border border-neutral-300 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#262626] rounded-xl font-semibold text-sm transition"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* DELETE MODAL */}
                {deletingItem && (
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                        onClick={() => setDeletingItem(null)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-[#141414] rounded-2xl shadow-2xl max-w-md w-full p-6 text-center border border-neutral-200 dark:border-[#262626]"
                        >
                            <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-2">
                                Delete Menu Item?
                            </h3>
                            <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-4">
                                You are about to delete <strong className="text-neutral-900 dark:text-white">{deletingItem.name}</strong>.
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDeletingItem(null)}
                                    className="flex-1 border border-neutral-300 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#262626] py-2.5 rounded-xl text-sm font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-red-700"
                                >
                                    Yes, Delete
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
