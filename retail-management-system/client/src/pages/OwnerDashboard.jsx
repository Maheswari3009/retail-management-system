import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { 
  LogOut, Store, UserPlus, Trash2, Bell, Check, Edit2, 
  Plus, IndianRupee, ShoppingBag, TrendingUp, AlertTriangle, X,
  Volume2, VolumeX, Square, Building2, ChevronDown, Radio,
  Sparkles, MapPin, Phone, Clock, Layers
} from 'lucide-react';
import { useVoiceAlert } from '../hooks/useVoiceAlert';

const colors = ['#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#10b981', '#f59e0b', '#06b6d4', '#14b8a6'];

const OwnerDashboard = () => {
  const { user, logout } = useAuth();
  
  // Voice Alert Hook
  const {
    isSpeaking,
    isMuted,
    autoAnnounce,
    toggleMute,
    toggleAutoAnnounce,
    stop: stopSpeaking,
    speakNotification,
    speakProductAlert,
    speakAllAlerts,
    testVoice
  } = useVoiceAlert();

  // Multi-Branch States
  const [branches, setBranches] = useState([]);
  const [activeBranchId, setActiveBranchId] = useState(null);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [branchForm, setBranchForm] = useState({
    shop_name: '',
    branch_name: '',
    address: '',
    contact: '',
    tax_id: '',
    hours: ''
  });

  // Cross-branch stock alerts
  const [allBranchAlerts, setAllBranchAlerts] = useState([]);
  const [voiceScope, setVoiceScope] = useState('current'); // 'current' | 'all'
  const [notifScope, setNotifScope] = useState('all'); // 'all' | 'current'

  // Dashboard Data States
  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [summary, setSummary] = useState({
    today: { profit: 0, units_sold: 0 },
    thisMonth: { profit: 0, units_sold: 0 },
    chartData: []
  });
  
  // UI States
  const [bellOpen, setBellOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddWorker, setShowAddWorker] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Form States
  const [shopForm, setShopForm] = useState({ 
    shop_name: '', 
    branch_name: '', 
    address: '', 
    contact: '', 
    tax_id: '', 
    hours: '' 
  });
  const [productForm, setProductForm] = useState({ 
    name: '', 
    category: '', 
    cost_price: '', 
    selling_price: '', 
    quantity_in_stock: '', 
    low_stock_threshold: '5',
    branch_id: ''
  });
  const [workerForm, setWorkerForm] = useState({ 
    name: '', 
    username: '', 
    password: '',
    branch_id: ''
  });
  
  // Toast notifications messages
  const [toast, setToast] = useState({ type: '', text: '' });
  const hasAutoAnnouncedRef = useRef(false);

  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast({ text: '', type: '' }), 4000);
  };

  // Fetch all dashboard & branch data
  const fetchDashboardData = async (targetBranchId = null) => {
    try {
      // 1. Fetch all branches
      const branchesRes = await fetch('/api/branches');
      let currentActiveId = targetBranchId;
      if (branchesRes.ok) {
        const branchesData = await branchesRes.json();
        setBranches(branchesData.branches || []);
        if (!currentActiveId) {
          currentActiveId = branchesData.active_branch_id;
        }
        setActiveBranchId(currentActiveId);
      }

      // 2. Fetch cross-branch stock alerts (for voice & alerts center)
      const allAlertsRes = await fetch('/api/branches/all-stock-alerts');
      let loadedAllAlerts = [];
      if (allAlertsRes.ok) {
        const alertsData = await allAlertsRes.json();
        loadedAllAlerts = alertsData.alerts || [];
        setAllBranchAlerts(loadedAllAlerts);
      }

      // 3. Fetch active branch shop details
      const shopQuery = currentActiveId ? `?branch_id=${currentActiveId}` : '';
      const shopRes = await fetch(`/api/shop${shopQuery}`);
      if (shopRes.ok) {
        const shopData = await shopRes.json();
        setShop(shopData);
        setShopForm({
          shop_name: shopData.shop_name || '',
          branch_name: shopData.branch_name || 'Main Branch',
          address: shopData.address || '',
          contact: shopData.contact || '',
          tax_id: shopData.tax_id || '',
          hours: shopData.hours || ''
        });
        setBranchForm(prev => ({
          ...prev,
          shop_name: shopData.shop_name || ''
        }));
      }

      // 4. Products for active branch
      const prodRes = await fetch(`/api/products${shopQuery}`);
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(prodData);
      }

      // 5. Workers list (with branch details)
      const workersRes = await fetch(`/api/shop/workers`);
      if (workersRes.ok) {
        const workersData = await workersRes.json();
        setWorkers(workersData);
      }

      // 6. Notifications (fetch with all_branches=true so owner sees all)
      const notifRes = await fetch(`/api/notifications?all_branches=true`);
      if (notifRes.ok) {
        const notifData = await notifRes.json();
        setNotifications(notifData);
        setUnreadCount(notifData.filter(n => !n.is_read).length);

        // Auto announce low stock if enabled and not already announced on this visit
        if (autoAnnounce && !isMuted && !hasAutoAnnouncedRef.current) {
          const unreadAlerts = notifData.filter(n => !n.is_read);
          if (unreadAlerts.length > 0) {
            hasAutoAnnouncedRef.current = true;
            // Short delay so browser UI finishes rendering
            setTimeout(() => {
              speakAllAlerts(unreadAlerts, shop?.branch_name || 'Main Branch', true);
            }, 800);
          }
        }
      }

      // 7. Sales summary metrics for active branch
      const summaryRes = await fetch(`/api/sales/summary${shopQuery}`);
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setSummary(summaryData);
      }
    } catch (err) {
      console.error('Error fetching owner data:', err);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Switch Active Branch
  const handleSwitchBranch = async (branchId) => {
    try {
      const response = await fetch(`/api/branches/switch/${branchId}`, {
        method: 'POST'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to switch branch.');

      setActiveBranchId(branchId);
      setBranchDropdownOpen(false);
      showToast(`Switched active branch to "${data.branch?.branch_name || 'Branch'}".`);
      fetchDashboardData(branchId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Add a New Branch
  const handleAddBranch = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branchForm)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to create branch.');

      showToast(`Branch "${branchForm.branch_name}" added successfully.`);
      setShowAddBranch(false);
      setBranchForm({
        shop_name: shop?.shop_name || '',
        branch_name: '',
        address: '',
        contact: '',
        tax_id: '',
        hours: ''
      });

      // Switch to the newly created branch
      if (data.branch?.id) {
        handleSwitchBranch(data.branch.id);
      } else {
        fetchDashboardData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Update Shop & Branch Details
  const handleUpdateShop = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/shop', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...shopForm,
          branch_id: activeBranchId
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update branch details.');
      
      showToast('Branch settings updated successfully.');
      fetchDashboardData(activeBranchId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Add a new product
  const handleAddProduct = async (e) => {
    e.preventDefault();
    const targetBranch = productForm.branch_id || activeBranchId;
    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: productForm.name,
          category: productForm.category,
          cost_price: parseFloat(productForm.cost_price),
          selling_price: parseFloat(productForm.selling_price),
          quantity_in_stock: parseInt(productForm.quantity_in_stock, 10),
          low_stock_threshold: parseInt(productForm.low_stock_threshold, 10),
          branch_id: targetBranch
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to create product.');

      showToast('Product added to inventory successfully.');
      setShowAddProduct(false);
      setProductForm({ 
        name: '', 
        category: '', 
        cost_price: '', 
        selling_price: '', 
        quantity_in_stock: '', 
        low_stock_threshold: '5',
        branch_id: ''
      });
      fetchDashboardData(activeBranchId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Edit/Restock existing product
  const handleEditProduct = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`/api/products/${editingProduct.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editingProduct.name,
          category: editingProduct.category,
          cost_price: parseFloat(editingProduct.cost_price),
          selling_price: parseFloat(editingProduct.selling_price),
          quantity_in_stock: parseInt(editingProduct.quantity_in_stock, 10),
          low_stock_threshold: parseInt(editingProduct.low_stock_threshold, 10)
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update product.');

      showToast('Inventory product updated.');
      setEditingProduct(null);
      fetchDashboardData(activeBranchId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Add Worker account with branch assignment
  const handleAddWorker = async (e) => {
    e.preventDefault();
    const targetBranch = workerForm.branch_id || activeBranchId;
    try {
      const response = await fetch('/api/shop/workers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workerForm.name,
          username: workerForm.username,
          password: workerForm.password,
          branch_id: targetBranch
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to register worker.');

      showToast(`Worker account registered for "${workerForm.name}" (@${workerForm.username}).`);
      setShowAddWorker(false);
      setWorkerForm({ name: '', username: '', password: '', branch_id: '' });
      fetchDashboardData(activeBranchId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Delete Worker account
  const handleDeleteWorker = async (id, name) => {
    if (!window.confirm(`Are you sure you want to permanently delete the worker account for "${name}"? This will immediately revoke their access.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/shop/workers/${id}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to delete worker.');

      showToast(`Worker account for "${name}" deleted.`);
      fetchDashboardData(activeBranchId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Mark notification as read
  const handleMarkAsRead = async (id) => {
    try {
      const response = await fetch(`/api/notifications/${id}/read`, {
        method: 'PATCH'
      });
      if (response.ok) {
        fetchDashboardData(activeBranchId);
      }
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  // Voice Announcement Handlers
  const handleAnnounceStock = () => {
    if (voiceScope === 'all') {
      speakAllAlerts(allBranchAlerts, shop?.branch_name, true);
    } else {
      const currentBranchLowStock = products.filter(p => p.quantity_in_stock < p.low_stock_threshold);
      speakAllAlerts(currentBranchLowStock, shop?.branch_name || 'Current Branch', false);
    }
  };

  // Filtered notifications
  const displayedNotifications = notifScope === 'all'
    ? notifications
    : notifications.filter(n => n.branch_id === activeBranchId);

  // Current active branch object
  const activeBranch = branches.find(b => b.id === activeBranchId) || shop;
  const currentBranchLowStockCount = products.filter(p => p.quantity_in_stock < p.low_stock_threshold).length;
  const totalLowStockAcrossAll = allBranchAlerts.length;

  // Extract keys dynamically from Recharts data array
  const productKeys = Array.from(
    new Set(
      summary.chartData.flatMap(d => Object.keys(d).filter(k => k !== 'month'))
    )
  );

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col font-outfit">
      
      {/* Toast Alert Banner */}
      {toast.text && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl transition-all ${
          toast.type === 'error' 
            ? 'bg-red-500/10 border-red-500/25 text-red-400' 
            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
        }`}>
          <span>{toast.text}</span>
        </div>
      )}

      {/* HEADER */}
      <header className="glass-panel sticky top-0 z-30 px-6 py-3.5 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Brand & Branch Selector */}
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-indigo-400" />
            </div>
            
            {/* Branch Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setBranchDropdownOpen(!branchDropdownOpen)}
                className="flex items-center gap-2.5 px-3 py-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 rounded-xl transition-all text-left cursor-pointer group"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-white tracking-tight">
                      {shop?.shop_name || 'Retail Store'}
                    </span>
                    <span className="text-[10px] uppercase font-semibold px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 rounded border border-indigo-500/30">
                      {activeBranch?.branch_name || 'Main Branch'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-slate-500 inline" />
                    <span className="truncate max-w-[200px]">{activeBranch?.address || 'Branch Location'}</span>
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-white transition-transform duration-200" />
              </button>

              {/* Branch Dropdown Menu */}
              {branchDropdownOpen && (
                <div className="absolute left-0 mt-2 w-80 glass-panel rounded-2xl shadow-2xl p-3 border border-slate-700/80 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between px-2 py-1.5 mb-2 border-b border-slate-800">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                      Switch Branch ({branches.length})
                    </span>
                    <button
                      onClick={() => {
                        setShowAddBranch(true);
                        setBranchDropdownOpen(false);
                      }}
                      className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Branch
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {branches.map(b => {
                      const isActive = b.id === activeBranchId;
                      return (
                        <div
                          key={b.id}
                          onClick={() => handleSwitchBranch(b.id)}
                          className={`p-2.5 rounded-xl cursor-pointer transition-all border ${
                            isActive
                              ? 'bg-indigo-600/15 border-indigo-500/40 text-white'
                              : 'bg-slate-900/60 hover:bg-slate-800/80 border-slate-800/80 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-xs text-white">{b.branch_name}</span>
                            {isActive ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 font-bold border border-indigo-500/30">
                                Active
                              </span>
                            ) : b.low_stock_count > 0 ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-400 font-bold border border-red-500/30">
                                {b.low_stock_count} low stock
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500">
                                {b.product_count} items
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 truncate">{b.address}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Header Navigation & Actions */}
          <div className="flex items-center gap-3">
            
            {/* Quick Voice Stock Alert Button */}
            <button
              onClick={handleAnnounceStock}
              className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-md cursor-pointer ${
                isSpeaking
                  ? 'bg-purple-600 text-white border-purple-400 shadow-purple-600/30 animate-pulse'
                  : 'bg-indigo-600/15 hover:bg-indigo-600/25 border-indigo-500/30 text-indigo-300 hover:text-white'
              }`}
              title="Speak low stock alert message aloud"
            >
              <Volume2 className="w-4 h-4 text-purple-400" />
              <span>{isSpeaking ? 'Announcing...' : 'Voice Stock Alert'}</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => setBellOpen(!bellOpen)}
                className={`p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-slate-300 relative transition-all ${
                  unreadCount > 0 ? 'animate-bell-shake text-amber-400 border-amber-500/30' : ''
                }`}
                title="Stock Alert Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-amber-500 text-slate-950 font-bold text-[10px] flex items-center justify-center rounded-full shadow-lg">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover with Voice Support */}
              {bellOpen && (
                <div className="absolute right-0 mt-3 w-88 glass-panel rounded-2xl shadow-2xl p-4 border border-slate-800 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between mb-3 border-b border-slate-800/80 pb-2.5">
                    <div>
                      <span className="font-semibold text-sm text-white flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        Stock Warnings
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Live inventory depletion alerts</p>
                    </div>
                    <button 
                      onClick={() => setBellOpen(false)}
                      className="text-slate-400 hover:text-white p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Voice Controls inside Popover */}
                  <div className="flex items-center justify-between gap-2 p-2 bg-purple-950/20 border border-purple-900/30 rounded-xl mb-3">
                    <button
                      onClick={() => speakAllAlerts(displayedNotifications, shop?.branch_name, notifScope === 'all')}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs rounded-lg transition-all shadow-md shadow-purple-600/20 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Announce All Warnings</span>
                    </button>

                    <div className="flex items-center rounded-lg bg-slate-900 p-0.5 border border-slate-800 text-[10px]">
                      <button
                        onClick={() => setNotifScope('all')}
                        className={`px-2 py-1 rounded font-medium transition-all ${notifScope === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setNotifScope('current')}
                        className={`px-2 py-1 rounded font-medium transition-all ${notifScope === 'current' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                      >
                        Branch
                      </button>
                    </div>
                  </div>

                  {/* Notifications List */}
                  <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                    {displayedNotifications.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">No stock warnings.</p>
                    ) : (
                      displayedNotifications.map(n => (
                        <div 
                          key={n.id} 
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl text-xs transition-colors border ${
                            n.is_read 
                              ? 'bg-slate-900/30 text-slate-400 border-slate-800/40' 
                              : 'bg-amber-500/10 text-amber-200 border-amber-500/20 shadow-sm'
                          }`}
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                          <div className="flex-grow">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="font-semibold text-[11px] text-white">{n.product_name}</span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-800/40">
                                {n.branch_name || 'Branch'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">{n.message}</p>
                            <span className="text-[10px] text-slate-500 mt-1 block">
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1 shrink-0">
                            {/* Individual Voice Speaker Button */}
                            <button
                              onClick={() => speakNotification(n, n.branch_name)}
                              className="p-1.5 bg-purple-500/15 hover:bg-purple-500/30 text-purple-300 hover:text-white rounded-lg transition-all cursor-pointer"
                              title="Listen to this stock warning"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>

                            {!n.is_read && (
                              <button
                                onClick={() => handleMarkAsRead(n.id)}
                                className="p-1.5 bg-amber-500/15 hover:bg-amber-500/30 text-amber-400 rounded-lg cursor-pointer transition-all"
                                title="Mark Read"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Owner Profile Badge */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-300">
              <span className="font-medium text-white">{user?.Maheswari}</span>
              <span className="text-xs text-slate-400 font-mono">({user?.email})</span>
              <span className="text-xs px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded ml-1 font-semibold">Owner</span>
            </div>

            {/* Logout */}
            <button
              onClick={logout}
              className="p-2 sm:px-3 sm:py-1.5 bg-red-950/20 hover:bg-red-950/40 border border-red-900/30 hover:border-red-900/60 text-red-400 rounded-xl text-sm font-medium flex items-center gap-2 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>


      {/* MAIN BODY */}
      <main className="max-w-7xl mx-auto w-full px-6 py-8 flex-grow space-y-8">
        
        {/* VOICE STOCK ALERT COMMAND CENTER */}
        <section className="glass-panel p-5 rounded-2xl border border-purple-500/20 bg-gradient-to-r from-purple-950/20 via-slate-900/40 to-indigo-950/20 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            
            {/* Left: Voice Status & Soundwave Animation */}
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-2xl relative flex items-center justify-center">
                <Volume2 className="w-6 h-6 text-purple-400" />
                {isSpeaking && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 rounded-full animate-ping"></span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                    <span>Voice Stock Alert Center</span>
                    <Sparkles className="w-4 h-4 text-purple-400 inline" />
                  </h2>
                  
                  {/* Animated Equalizer Waveform while speaking */}
                  {isSpeaking && (
                    <div className="flex items-end gap-1 h-5 px-2 py-0.5 bg-purple-950/40 border border-purple-500/30 rounded-lg">
                      <span className="sound-wave-bar"></span>
                      <span className="sound-wave-bar"></span>
                      <span className="sound-wave-bar"></span>
                      <span className="sound-wave-bar"></span>
                      <span className="sound-wave-bar"></span>
                      <span className="text-[10px] text-purple-300 font-semibold ml-1">Speaking...</span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-400 mt-0.5">
                  Audible speech announcements for low stock alerts with branch locations & stock counts.
                </p>
              </div>
            </div>

            {/* Right: Interactive Voice Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              
              {/* Scope Selector: Current Branch vs All Branches */}
              <div className="flex items-center rounded-xl bg-slate-900/90 border border-slate-800 p-1 text-xs">
                <button
                  onClick={() => setVoiceScope('current')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    voiceScope === 'current' 
                      ? 'bg-indigo-600 text-white shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Current Branch ({currentBranchLowStockCount})
                </button>
                <button
                  onClick={() => setVoiceScope('all')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    voiceScope === 'all' 
                      ? 'bg-purple-600 text-white shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All Branches ({totalLowStockAcrossAll})
                </button>
              </div>

              {/* Primary Voice Announce Button */}
              <button
                onClick={handleAnnounceStock}
                className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-lg shadow-purple-600/20 transition-all cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Announce Stock Alerts</span>
              </button>

              {/* Stop Speaking Button (when active) */}
              {isSpeaking && (
                <button
                  onClick={stopSpeaking}
                  className="flex items-center gap-1.5 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-semibold py-2 px-3 rounded-xl transition-all cursor-pointer"
                  title="Stop voice announcement"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              )}

              {/* Auto Announce Toggle */}
              <button
                onClick={toggleAutoAnnounce}
                className={`flex items-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  autoAnnounce 
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' 
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
                title="Automatically read alerts aloud when low stock is detected"
              >
                <Radio className={`w-3.5 h-3.5 ${autoAnnounce ? 'text-emerald-400 animate-pulse' : ''}`} />
                <span>Auto: {autoAnnounce ? 'ON' : 'OFF'}</span>
              </button>

              {/* Mute Toggle */}
              <button
                onClick={toggleMute}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  isMuted 
                    ? 'bg-red-950/30 border-red-900/40 text-red-400' 
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                }`}
                title={isMuted ? 'Unmute voice alerts' : 'Mute voice alerts'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {/* Test Audio Chime & Speech */}
              <button
                onClick={() => testVoice(shop?.branch_name)}
                className="py-2 px-3 rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-medium transition-all cursor-pointer"
                title="Play chime and test speech synthesis"
              >
                Test Voice
              </button>
            </div>

          </div>
        </section>


        {/* METRICS CARDS SECTION */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          
          <div className="glass-card p-6 rounded-2xl flex items-center gap-5">
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <IndianRupee className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">Today's Profit</span>
              <h3 className="text-2xl font-bold text-white mt-0.5">₹{summary.today.profit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
              <p className="text-slate-500 text-[11px] mt-0.5">{activeBranch?.branch_name || 'Active Branch'}</p>
            </div>
          </div>

          <div className="glass-card p-6 rounded-2xl flex items-center gap-5">
            <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
              <TrendingUp className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">This Month's Profit</span>
              <h3 className="text-2xl font-bold text-white mt-0.5">₹{summary.thisMonth.profit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
              <p className="text-slate-500 text-[11px] mt-0.5">Current billing cycle</p>
            </div>
          </div>

          <div className="glass-card p-6 rounded-2xl flex items-center gap-5">
            <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl">
              <ShoppingBag className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">Units Sold (Month)</span>
              <h3 className="text-2xl font-bold text-white mt-0.5">{summary.thisMonth.units_sold} units</h3>
              <p className="text-slate-500 text-[11px] mt-0.5">Branch inventory decrement</p>
            </div>
          </div>

          {/* Cross-Branch & Low Stock Overview Card */}
          <div className="glass-card p-6 rounded-2xl flex items-center gap-5">
            <div className={`p-3 rounded-xl border ${
              totalLowStockAcrossAll > 0 
                ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' 
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            }`}>
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">Owner Branches</span>
              <h3 className="text-2xl font-bold text-white mt-0.5">{branches.length} Branches</h3>
              <p className={`text-[11px] mt-0.5 font-semibold ${totalLowStockAcrossAll > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {totalLowStockAcrossAll > 0 ? `⚠️ ${totalLowStockAcrossAll} low stock items across branches` : '✅ All branches well stocked'}
              </p>
            </div>
          </div>
        </section>


        {/* STORE BRANCHES MANAGEMENT SECTION */}
        <section className="glass-panel p-6 rounded-2xl shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-semibold text-white font-outfit flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-400" />
                <span>Store Branches Management</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Manage different retail locations, monitor branch inventory status, and trigger voice stock announcements
              </p>
            </div>

            <button
              onClick={() => setShowAddBranch(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold py-2 px-4 rounded-lg flex items-center gap-1.5 self-start shadow-md shadow-indigo-600/10 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Branch</span>
            </button>
          </div>

          {/* Branch Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {branches.map(b => {
              const isActive = b.id === activeBranchId;
              return (
                <div 
                  key={b.id} 
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                    isActive 
                      ? 'bg-indigo-950/20 border-indigo-500/40 shadow-lg shadow-indigo-900/10 ring-1 ring-indigo-500/30' 
                      : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-white text-base">{b.branch_name}</h3>
                          {isActive && (
                            <span className="text-[10px] px-2 py-0.5 bg-indigo-500/20 text-indigo-300 font-bold rounded-full border border-indigo-500/30">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 font-medium mt-0.5">{b.shop_name}</p>
                      </div>

                      {/* Voice speaker button for this branch */}
                      <button
                        onClick={() => {
                          const branchAlerts = allBranchAlerts.filter(a => a.branch_id === b.id);
                          speakAllAlerts(branchAlerts, b.branch_name, false);
                        }}
                        className="p-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/20 rounded-xl transition-all cursor-pointer"
                        title={`Announce low stock alerts for ${b.branch_name}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-400 mb-4">
                      <p className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{b.address}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{b.contact}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{b.hours}</span>
                      </p>
                    </div>
                  </div>

                  <div>
                    {/* Stats Pill Badges */}
                    <div className="grid grid-cols-3 gap-2 py-3 border-t border-slate-800/80 text-center text-xs mb-3">
                      <div className="bg-slate-950/40 p-1.5 rounded-lg border border-slate-800/60">
                        <span className="block font-bold text-white">{b.product_count}</span>
                        <span className="text-[10px] text-slate-500">Products</span>
                      </div>
                      <div className="bg-slate-950/40 p-1.5 rounded-lg border border-slate-800/60">
                        <span className="block font-bold text-white">{b.worker_count}</span>
                        <span className="text-[10px] text-slate-500">Staff</span>
                      </div>
                      <div className={`p-1.5 rounded-lg border ${
                        b.low_stock_count > 0 
                          ? 'bg-red-500/10 border-red-500/25 text-red-400 font-bold' 
                          : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400 font-bold'
                      }`}>
                        <span className="block">{b.low_stock_count}</span>
                        <span className="text-[10px]">{b.low_stock_count > 0 ? 'Low Stock' : 'Stock OK'}</span>
                      </div>
                    </div>

                    {/* Switch Button */}
                    {!isActive ? (
                      <button
                        onClick={() => handleSwitchBranch(b.id)}
                        className="w-full py-2 px-3 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-xl text-xs font-semibold transition-all border border-slate-700 hover:border-indigo-500 cursor-pointer"
                      >
                        Switch to this Branch
                      </button>
                    ) : (
                      <div className="w-full py-2 px-3 bg-indigo-500/15 text-indigo-300 rounded-xl text-xs font-bold text-center border border-indigo-500/30">
                        ✓ Currently Managing This Branch
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>


        {/* CHARTS & BRANCH DETAILS SETTINGS GRID */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Recharts Bar Chart */}
          <div className="lg:col-span-7 glass-panel p-6 rounded-2xl shadow-xl flex flex-col min-h-[350px]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Sales & Unit Trends</h2>
                <p className="text-xs text-slate-400">Monthly units sold for {activeBranch?.branch_name || 'Active Branch'}</p>
              </div>
            </div>
            
            <div className="flex-grow w-full">
              {summary.chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">No sales records to plot.</div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={summary.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }} />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                    {productKeys.map((pKey, idx) => (
                      <Bar key={pKey} dataKey={pKey} fill={colors[idx % colors.length]} radius={[4, 4, 0, 0]} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Branch Details Settings Form */}
          <div className="lg:col-span-5 glass-panel p-6 rounded-2xl shadow-xl flex flex-col">
            <h2 className="text-lg font-semibold text-white mb-1">Branch Details & Settings</h2>
            <p className="text-xs text-slate-400 mb-4">Editing details for: <span className="font-semibold text-indigo-400">{activeBranch?.branch_name}</span></p>
            
            <form onSubmit={handleUpdateShop} className="space-y-4 text-sm flex-grow">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 text-xs mb-1">Branch Name</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                    value={shopForm.branch_name}
                    onChange={(e) => setShopForm({ ...shopForm, branch_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs mb-1">Shop / Brand</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                    value={shopForm.shop_name}
                    onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 text-xs mb-1">Branch Address</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                  value={shopForm.address}
                  onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 text-xs mb-1">Contact Phone</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                    value={shopForm.contact}
                    onChange={(e) => setShopForm({ ...shopForm, contact: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs mb-1">Tax / GSTIN ID</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                    value={shopForm.tax_id}
                    onChange={(e) => setShopForm({ ...shopForm, tax_id: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 text-xs mb-1">Operating Hours</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                  value={shopForm.hours}
                  onChange={(e) => setShopForm({ ...shopForm, hours: e.target.value })}
                />
              </div>

              <button
                type="submit"
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium py-2 px-4 rounded-lg border border-slate-700 hover:border-slate-600 transition-all text-xs cursor-pointer"
              >
                Save Branch Details
              </button>
            </form>
          </div>
        </section>


        {/* INVENTORY STOCK CONTROL TABLE WITH VOICE ALERTS */}
        <section className="glass-panel p-6 rounded-2xl shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-white font-outfit">Inventory Stock Control</h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 font-bold">
                  {activeBranch?.branch_name || 'Active Branch'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Manage products, prices, and listen to voice warnings on low-stock items
              </p>
            </div>

            <div className="flex items-center gap-3">
              {currentBranchLowStockCount > 0 && (
                <button
                  onClick={() => {
                    const lowStockItems = products.filter(p => p.quantity_in_stock < p.low_stock_threshold);
                    speakAllAlerts(lowStockItems, activeBranch?.branch_name, false);
                  }}
                  className="bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-semibold py-2 px-3.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Announce all low stock items in this branch"
                >
                  <Volume2 className="w-4 h-4 text-purple-400" />
                  <span>Hear Branch Alerts ({currentBranchLowStockCount})</span>
                </button>
              )}

              <button
                onClick={() => setShowAddProduct(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold py-2 px-4 rounded-lg flex items-center gap-1.5 shadow-md shadow-indigo-600/10 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/20">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/50 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Product Name</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-center">Cost Price</th>
                  <th className="py-3.5 px-4 text-center">Selling Price</th>
                  <th className="py-3.5 px-4 text-center">Current Stock</th>
                  <th className="py-3.5 px-4 text-center">Voice Alert</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-500">
                      No inventory products found in {activeBranch?.branch_name}. Click "+ Add Product" to seed this branch.
                    </td>
                  </tr>
                ) : (
                  products.map(p => {
                    const isLowStock = p.quantity_in_stock < p.low_stock_threshold;
                    return (
                      <tr key={p.id} className="hover:bg-slate-900/20 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-white flex items-center gap-2">
                          {p.name}
                          {isLowStock && (
                            <span className="px-2 py-0.5 text-[9px] font-bold bg-red-500/15 border border-red-500/20 text-red-400 rounded-full">
                              LOW STOCK ({p.quantity_in_stock}/{p.low_stock_threshold})
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400">{p.category}</td>
                        <td className="py-3.5 px-4 text-center text-slate-300 font-mono">₹{p.cost_price.toFixed(2)}</td>
                        <td className="py-3.5 px-4 text-center text-emerald-400 font-mono">₹{p.selling_price.toFixed(2)}</td>
                        <td className={`py-3.5 px-4 text-center font-bold ${isLowStock ? 'text-red-400' : 'text-indigo-400'}`}>
                          {p.quantity_in_stock}
                        </td>
                        
                        {/* Voice Alert Speaker Column */}
                        <td className="py-3.5 px-4 text-center">
                          {isLowStock ? (
                            <button
                              onClick={() => speakProductAlert(p, activeBranch?.branch_name)}
                              className="p-1.5 bg-purple-500/15 hover:bg-purple-500/30 text-purple-300 hover:text-white rounded-lg transition-all inline-flex items-center gap-1 text-xs cursor-pointer"
                              title="Listen to low stock voice alert"
                            >
                              <Volume2 className="w-3.5 h-3.5 text-purple-400" />
                              <span className="text-[11px] font-semibold">Speak Alert</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-600">Optimal</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => setEditingProduct(p)}
                            className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white rounded border border-slate-800 transition-all inline-flex items-center gap-1.5 text-xs cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit/Restock</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>


        {/* STAFF & WORKER MANAGEMENT */}
        <section className="glass-panel p-6 rounded-2xl shadow-xl grid grid-cols-1 md:grid-cols-12 gap-8">
          
          {/* Workers Table */}
          <div className="md:col-span-7 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Staff Management</h2>
              <p className="text-xs text-slate-400 mt-0.5">Review worker accounts across your retail branches</p>
            </div>
            
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/20">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/50 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Staff Member</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Assigned Branch</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {workers.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-slate-500">No workers registered yet.</td>
                    </tr>
                  ) : (
                    workers.map(w => (
                      <tr key={w.id} className="hover:bg-slate-900/20 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-white">{w.name}</td>
                        <td className="py-3.5 px-4 text-slate-400 font-mono font-bold">@{w.username}</td>
                        <td className="py-3.5 px-4 text-indigo-300 font-medium">
                          <span className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-[10px]">
                            {w.branch_name || 'Main Branch'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => handleDeleteWorker(w.id, w.name)}
                            className="p-1.5 bg-red-950/20 hover:bg-red-950/40 text-red-400 hover:text-red-300 border border-red-900/20 hover:border-red-900/55 rounded transition-all inline-flex items-center gap-1 cursor-pointer"
                            title="Delete Worker Account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add Worker Form */}
          <div className="md:col-span-5 glass-card p-5 rounded-xl border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <UserPlus className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white">Add Worker Account</h3>
              </div>
              
              <form onSubmit={handleAddWorker} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="John Doe"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={workerForm.name}
                    onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Username (Login ID)</label>
                  <input
                    type="text"
                    required
                    placeholder="johndoe (min 3 chars)"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={workerForm.username}
                    onChange={(e) => setWorkerForm({ ...workerForm, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Min 6 characters"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={workerForm.password}
                    onChange={(e) => setWorkerForm({ ...workerForm, password: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Assign to Branch</label>
                  <select
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={workerForm.branch_id || activeBranchId || ''}
                    onChange={(e) => setWorkerForm({ ...workerForm, branch_id: e.target.value })}
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.branch_name} ({b.address})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 px-4 rounded-lg shadow-md shadow-indigo-600/10 transition-all text-xs cursor-pointer"
                >
                  Create Worker Login
                </button>
              </form>
            </div>
          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="py-6 border-t border-slate-800/80 bg-slate-950/40 text-center text-xs text-slate-500">
        <p>© 2026 AuraRetail Systems. Multi-Branch Operations & Voice Stock Alert Suite.</p>
      </footer>


      {/* ADD BRANCH MODAL */}
      {showAddBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl p-6 shadow-2xl relative border border-slate-700 animate-in fade-in zoom-in-95 duration-150">
            <button 
              onClick={() => setShowAddBranch(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <Building2 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-bold text-white font-outfit">Add New Store Branch</h3>
            </div>
            
            <form onSubmit={handleAddBranch} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Branch Name</label>
                <input
                  type="text" required placeholder="e.g. Bellevue Uptown or Airport Mall"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={branchForm.branch_name}
                  onChange={(e) => setBranchForm({ ...branchForm, branch_name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Shop / Company Brand</label>
                <input
                  type="text" required
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={branchForm.shop_name}
                  onChange={(e) => setBranchForm({ ...branchForm, shop_name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Branch Address</label>
                <input
                  type="text" required placeholder="e.g. 789 Bellevue Square, Bellevue, WA"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={branchForm.address}
                  onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Contact Phone</label>
                  <input
                    type="text" required placeholder="+1 (425) 555-0244"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={branchForm.contact}
                    onChange={(e) => setBranchForm({ ...branchForm, contact: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Tax / Registration ID</label>
                  <input
                    type="text" required placeholder="TX-123456"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={branchForm.tax_id}
                    onChange={(e) => setBranchForm({ ...branchForm, tax_id: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Operating Hours</label>
                <input
                  type="text" required placeholder="9:00 AM - 9:00 PM"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={branchForm.hours}
                  onChange={(e) => setBranchForm({ ...branchForm, hours: e.target.value })}
                />
              </div>

              <div className="flex gap-3 mt-5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBranch(false)}
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-slate-400 py-2 px-4 rounded-lg border border-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 px-4 rounded-lg shadow-md shadow-indigo-600/10 cursor-pointer"
                >
                  Create Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* ADD PRODUCT MODAL */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl p-6 shadow-2xl relative border border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <button 
              onClick={() => setShowAddProduct(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-bold text-white mb-4 font-outfit">Add New Product</h3>
            
            <form onSubmit={handleAddProduct} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Target Branch</label>
                <select
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={productForm.branch_id || activeBranchId || ''}
                  onChange={(e) => setProductForm({ ...productForm, branch_id: e.target.value })}
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.branch_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Product Name</label>
                <input
                  type="text" required placeholder="e.g. Organic Honey"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <input
                    type="text" required placeholder="e.g. Pantry"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Low Stock Limit (Threshold)</label>
                  <input
                    type="number" required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={productForm.low_stock_threshold}
                    onChange={(e) => setProductForm({ ...productForm, low_stock_threshold: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Cost (₹)</label>
                  <input
                    type="number" step="0.01" required placeholder="0.00"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                    value={productForm.cost_price}
                    onChange={(e) => setProductForm({ ...productForm, cost_price: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Sell (₹)</label>
                  <input
                    type="number" step="0.01" required placeholder="0.00"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                    value={productForm.selling_price}
                    onChange={(e) => setProductForm({ ...productForm, selling_price: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Initial Qty</label>
                  <input
                    type="number" required placeholder="0"
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={productForm.quantity_in_stock}
                    onChange={(e) => setProductForm({ ...productForm, quantity_in_stock: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-slate-400 py-2 px-4 rounded-lg border border-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 px-4 rounded-lg shadow-md shadow-indigo-600/10 cursor-pointer"
                >
                  Add Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* EDIT / RESTOCK PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl p-6 shadow-2xl relative border border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <button 
              onClick={() => setEditingProduct(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-bold text-white mb-4 font-outfit">Edit & Restock Product</h3>
            
            <form onSubmit={handleEditProduct} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Product Name</label>
                <input
                  type="text" required
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <input
                    type="text" required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Low Stock Limit</label>
                  <input
                    type="number" required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={editingProduct.low_stock_threshold}
                    onChange={(e) => setEditingProduct({ ...editingProduct, low_stock_threshold: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Cost (₹)</label>
                  <input
                    type="number" step="0.01" required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-semibold"
                    value={editingProduct.cost_price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, cost_price: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Sell (₹)</label>
                  <input
                    type="number" step="0.01" required
                    className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-semibold"
                    value={editingProduct.selling_price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, selling_price: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-amber-400 font-semibold mb-1">Restock Stock Qty</label>
                  <input
                    type="number" required
                    className="w-full bg-slate-900 border border-amber-500/50 focus:border-amber-500 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-1 focus:ring-amber-500 font-bold"
                    value={editingProduct.quantity_in_stock}
                    onChange={(e) => setEditingProduct({ ...editingProduct, quantity_in_stock: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-slate-400 py-2 px-4 rounded-lg border border-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold py-2 px-4 rounded-lg shadow-md shadow-amber-600/10 cursor-pointer"
                >
                  Apply Updates
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default OwnerDashboard;
