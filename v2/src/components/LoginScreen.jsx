import React, { useState } from 'react';
import subMasterLogo from '../assets/logo.png';
import { Layers, Lock, Mail, ArrowLeft, AlertCircle, Loader2 } from 'lucide-react';
import { useData } from '../context/DataContext';

export const LoginScreen = () => {
  const { login } = useData();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('يرجى ملء جميع الحقول');
      return;
    }
    setIsLoading(true);
    setErrorMsg('');
    try {
      await login(email, password);
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة');
      } else {
        setErrorMsg(err.message || 'فشل تسجيل الدخول، تأكد من الاتصال');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-screen fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050811]/90 backdrop-blur-2xl select-none">
      {/* Ambient glowing orbs */}
      <div className="absolute w-96 h-96 -top-20 -left-20 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none animate-pulse"></div>
      <div className="absolute w-96 h-96 -bottom-20 -right-20 bg-purple-600/20 rounded-full blur-3xl pointer-events-none animate-pulse"></div>

      <div className="w-full max-w-md glass-panel-heavy p-8 md:p-10 relative overflow-hidden border border-white/10 shadow-2xl shadow-indigo-950/50">
        {/* Glow Line on Top */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent"></div>

        {/* Brand Header */}
        <div className="text-center mb-8">
          <img 
            src={subMasterLogo} 
            alt="SubMaster" 
            className="w-20 h-20 mx-auto rounded-3xl shadow-2xl shadow-indigo-500/30 mb-4 object-cover" 
          />
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
            Sub<span className="text-indigo-400">Master</span>
            <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-500/30 font-bold uppercase">
              V2 Ultra
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-2 font-medium">
            تسجيل الدخول لإدارة الحسابات والاشتراكات الموحدة
          </p>
        </div>

        {/* Error Feedback */}
        {errorMsg && (
          <div className="mb-6 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 text-rose-300 text-xs font-semibold animate-shake">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">البريد الإلكتروني</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@submaster.com"
                dir="ltr"
                className="w-full bg-slate-900/80 border border-slate-700/80 rounded-2xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-sans"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">كلمة المرور</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="w-full bg-slate-900/80 border border-slate-700/80 rounded-2xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-sans"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/50 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارِ التحقق ومزامنة الداتا...</span>
              </>
            ) : (
              <>
                <span>دخول لوحة التحكم</span>
                <ArrowLeft className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Project note */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500">
            متصل تلقائياً بقاعدة بيانات فايربيس: <span className="font-mono text-indigo-400">accountsmanager-8c4d2</span>
          </p>
        </div>
      </div>
    </div>
  );
};

