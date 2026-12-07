import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, ShoppingCart, User, Store, ClipboardList, AlertCircle, CheckCircle2 } from 'lucide-react';

const WorkerDashboard = () => {
  const { user, logout } = useAuth();
  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  
  // Form State
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Fetch initial data
  const fetchData = async () => {
    try {
      // Fetch shop details
      const shopRes = await fetch('/api/shop');
      if (shopRes.ok) {
        const shopData = await shopRes.json();
        setShop(shopData);
      }

      // Fetch products (worker gets name + stock only)
      const productsRes = await fetch('/api/products');
      if (productsRes.ok) {
        const productsData = await productsRes.json();
        setProducts(productsData);
      }

      // Fetch worker's own sales today
      const salesRes = await fetch('/api/sales/mine');
      if (salesRes.ok) {
        const salesData = await salesRes.json();
        setSales(salesData);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRecordSale = async (e) => {
    e.preventDefault();
    if (!selectedProductId) {
      setMsg({ type: 'error', text: 'Please select a product.' });
      return;
    }
    if (quantity <= 0) {
      setMsg({ type: 'error', text: 'Quantity must be at least 1.' });
      return;
    }

    setSubmitting(true);
    setMsg({ type: '', text: '' });

    try {
      const response = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: parseInt(selectedProductId, 10),
          quantity_sold: parseInt(quantity, 10)
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to record sale.');
      }

      // Show success message
      setMsg({
        type: 'success',
        text: `Successfully recorded sale: ${quantity}x "${data.data.product_name}"`
      });

      // Reset form
      setSelectedProductId('');
      setQuantity(1);

      // Refresh products and sales list
      fetchData();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (dateStr) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col font-outfit">
      {/* Top Navbar */}
      <header className="glass-panel sticky top-0 z-30 px-6 py-4 shadow-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
              <Store className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                {shop ? shop.shop_name : 'Retail Management'}
              </h1>
              <p className="text-xs text-slate-400 flex items-center gap-1">
                <span>{shop ? shop.address : 'Loading shop details...'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-300">
              <User className="w-4 h-4 text-indigo-400" />
              <span className="font-medium">{user?.name} (@{user?.username})</span>
              <span className="text-xs px-1.5 py-0.5 bg-indigo-500/20 text-indigo-400 rounded">Worker</span>
            </div>

            <button
              onClick={logout}
              className="p-2 sm:px-3 sm:py-1.5 bg-red-950/20 hover:bg-red-950/40 border border-red-900/30 hover:border-red-900/60 text-red-400 rounded-lg text-sm font-medium flex items-center gap-2 transition-all"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto w-full px-6 py-8 flex-grow grid grid-cols-1 md:grid-cols-12 gap-8">
        
        {/* Record Sale Section */}
        <section className="md:col-span-5 flex flex-col gap-6">
          <div className="glass-panel p-6 rounded-2xl shadow-xl flex-grow">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-lg">
                <ShoppingCart className="w-5 h-5 text-indigo-400" />
              </div>
              <h2 className="text-lg font-semibold text-white">Record New Sale</h2>
            </div>

            {msg.text && (
              <div className={`flex items-start gap-3 p-3.5 rounded-lg text-sm border mb-5 ${
                msg.type === 'success' 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              }`}>
                {msg.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <span>{msg.text}</span>
              </div>
            )}

            <form onSubmit={handleRecordSale} className="space-y-5">
              <div>
                <label className="block text-slate-300 text-sm font-medium mb-1.5">
                  Select Product
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2.5 px-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all text-sm cursor-pointer"
                  disabled={submitting}
                >
                  <option value="">-- Choose Product (Name - Stock) --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.quantity_in_stock <= 0}>
                      {p.name} ({p.quantity_in_stock > 0 ? `${p.quantity_in_stock} left` : 'OUT OF STOCK'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 text-sm font-medium mb-1.5">
                  Quantity Sold
                </label>
                <input
                  type="number"
                  min="1"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2.5 px-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all text-sm"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 0))}
                  disabled={submitting}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedProductId}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 rounded-lg shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm"
              >
                {submitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4" />
                    <span>Submit Transaction</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </section>

        {/* Worker History Log Section */}
        <section className="md:col-span-7 flex flex-col gap-6">
          <div className="glass-panel p-6 rounded-2xl shadow-xl flex-grow overflow-hidden flex flex-col">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                <ClipboardList className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">My Sales Today</h2>
                <p className="text-xs text-slate-400 mt-0.5">Logs of items you sold during this shift</p>
              </div>
            </div>

            <div className="flex-grow overflow-y-auto max-h-[400px] rounded-lg border border-slate-800 bg-slate-950/20">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/50 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4 text-center">Quantity</th>
                    <th className="py-3 px-4 text-right">Sale Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {sales.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-slate-500">
                        No transactions completed yet today.
                      </td>
                    </tr>
                  ) : (
                    sales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-slate-900/20 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-white">{sale.product_name}</td>
                        <td className="py-3.5 px-4 text-center text-indigo-400 font-semibold">{sale.quantity_sold}</td>
                        <td className="py-3.5 px-4 text-right text-slate-400">{formatTime(sale.sale_date)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="mt-auto py-6 border-t border-slate-800/80 bg-slate-950/40 text-center text-xs text-slate-500">
        <p>© 2026 AuraRetail Systems. Locked to authorized personnel only.</p>
      </footer>
    </div>
  );
};

export default WorkerDashboard;
