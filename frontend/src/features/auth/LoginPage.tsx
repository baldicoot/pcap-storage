import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/api/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SliderCaptcha } from '@/components/SliderCaptcha';
import { cn } from '@/lib/utils';

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [isVerified, setIsVerified] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleCaptchaVerified = useCallback((verified: boolean) => {
    setIsVerified(verified);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const response = await authApi.login({ username, password });
      login(response.access_token, response.user);
      navigate('/stats');
    } catch (err: any) {
      setError(err.response?.data?.detail || '登录失败，请检查用户名和密码');
      setIsVerified(false);
      setCaptchaKey((k) => k + 1);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Side - Visual Panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950">
        {/* Animated Grid Pattern */}
        <div className="absolute inset-0">
          <svg className="absolute inset-0 w-full h-full opacity-20" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-cyan-400"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>

          {/* Floating Nodes */}
          <div className="absolute top-1/4 left-1/4 w-3 h-3 bg-cyan-400 rounded-full animate-pulse opacity-60" />
          <div className="absolute top-1/3 right-1/3 w-2 h-2 bg-indigo-400 rounded-full animate-pulse opacity-40" style={{ animationDelay: '0.5s' }} />
          <div className="absolute bottom-1/4 left-1/3 w-2 h-2 bg-cyan-400 rounded-full animate-pulse opacity-50" style={{ animationDelay: '1s' }} />
          <div className="absolute top-2/3 right-1/4 w-4 h-4 bg-indigo-500 rounded-full animate-pulse opacity-30" style={{ animationDelay: '1.5s' }} />

          {/* Connection Lines */}
          <svg className="absolute inset-0 w-full h-full opacity-30" xmlns="http://www.w3.org/2000/svg">
            <line x1="25%" y1="25%" x2="33%" y2="33%" stroke="currentColor" strokeWidth="0.5" className="text-cyan-400" />
            <line x1="75%" y1="33%" x2="66%" y2="50%" stroke="currentColor" strokeWidth="0.5" className="text-indigo-400" />
            <line x1="33%" y1="75%" x2="50%" y2="66%" stroke="currentColor" strokeWidth="0.5" className="text-cyan-400" />
          </svg>
        </div>

        {/* Center Content */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full px-12 text-white">
          {/* Logo/Icon */}
          <div className="mb-8 p-6 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10">
            <svg width="80" height="80" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-cyan-400">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="12" cy="12" r="2" fill="currentColor" className="text-indigo-400"/>
            </svg>
          </div>

          <h1 className="text-4xl font-bold mb-4 tracking-tight">PCAP Storage</h1>
          <p className="text-lg text-slate-300 text-center max-w-md leading-relaxed">
            专业网络数据包存储与分析系统<br/>
            <span className="text-slate-400 text-sm">Secure Packet Capture Storage Platform</span>
          </p>

          {/* Feature Pills */}
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            {['实时分析', '安全存储', '高效检索'].map((feature) => (
              <span key={feature} className="px-4 py-1.5 rounded-full text-sm bg-white/10 border border-white/20 text-slate-200">
                {feature}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom Gradient Fade */}
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-slate-900 to-transparent" />
      </div>

      {/* Right Side - Login Form */}
      <div className="flex-1 flex items-center justify-center px-8 sm:px-12 lg:px-16 bg-white dark:bg-slate-950">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-8">
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">PCAP Storage</h1>
            <p className="text-slate-500 mt-2">网络数据包存储系统</p>
          </div>

          {/* Form Header */}
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">欢迎回来</h2>
            <p className="text-slate-500">请登录您的账户以继续</p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  用户名
                </Label>
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  className={cn(
                    "h-11 px-4 rounded-lg border-slate-200 dark:border-slate-800",
                    "bg-slate-50 dark:bg-slate-900",
                    "focus:ring-2 focus:ring-cyan-500 focus:border-transparent",
                    "transition-all duration-200"
                  )}
                  placeholder="输入用户名"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  密码
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className={cn(
                    "h-11 px-4 rounded-lg border-slate-200 dark:border-slate-800",
                    "bg-slate-50 dark:bg-slate-900",
                    "focus:ring-2 focus:ring-cyan-500 focus:border-transparent",
                    "transition-all duration-200"
                  )}
                  placeholder="输入密码"
                />
              </div>
            </div>

              {/* Slider Captcha */}
              <SliderCaptcha key={captchaKey} onVerified={handleCaptchaVerified} />

            <Button
              type="submit"
              disabled={isLoading || !isVerified}
              className={cn(
                "w-full h-11 rounded-lg font-medium",
                "bg-slate-900 dark:bg-cyan-600",
                "hover:bg-slate-800 dark:hover:bg-cyan-700",
                "transition-all duration-200",
                "disabled:opacity-50"
              )}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  登录中...
                </span>
              ) : (
                '登录'
              )}
            </Button>
          </form>

          {/* Footer */}
          <div className="pt-6 text-center text-sm text-slate-400">
            <p>安全网络数据包管理系统</p>
          </div>
        </div>
      </div>
    </div>
  );
}
