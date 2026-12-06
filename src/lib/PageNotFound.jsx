import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';


export default function PageNotFound() {
    const location = useLocation();
    const navigate = useNavigate();
    const pageName = location.pathname.substring(1);
    const homeTarget = location.pathname.startsWith('/app')
        ? { to: '/app', label: 'Realtor home' }
        : location.pathname.startsWith('/my-properties')
            ? { to: '/my-properties/dashboard', label: 'Buyer home' }
            : { to: '/', label: 'HapSTR home' };
    useEffect(() => {
        const meta = document.createElement('meta');
        meta.name = 'prerender-status-code';
        meta.content = '404';
        document.head.appendChild(meta);
        return () => meta.remove();
    }, []);

    const { data: authData, isFetched } = useQuery({
        queryKey: ['user'],
        queryFn: async () => {
            try {
                const user = await base44.auth.me();
                return { user, isAuthenticated: true };
            } catch (error) {
                return { user: null, isAuthenticated: false };
            }
        }
    });
    
    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
            <div className="max-w-md w-full">
                <div className="text-center space-y-6">
                    {/* 404 Error Code */}
                    <div className="space-y-2">
                        <h1 className="text-7xl font-light text-slate-300">404</h1>
                        <div className="h-0.5 w-16 bg-slate-200 mx-auto"></div>
                    </div>
                    
                    {/* Main Message */}
                    <div className="space-y-3">
                        <h2 className="text-2xl font-medium text-slate-800">
                            Page Not Found
                        </h2>
                        <p className="text-slate-600 leading-relaxed">
                            The page <span className="font-medium text-slate-700">"{pageName}"</span> could not be found in this application.
                        </p>
                    </div>
                    
                    {/* Admin Note */}
                    {isFetched && authData.isAuthenticated && authData.user?.role === 'admin' && (
                        <div className="mt-8 p-4 bg-slate-100 rounded-lg border border-slate-200">
                            <div className="flex items-start space-x-3">
                                <div className="flex-shrink-0 w-5 h-5 rounded-full bg-orange-100 flex items-center justify-center mt-0.5">
                                    <div className="w-2 h-2 rounded-full bg-orange-400"></div>
                                </div>
                                <div className="text-left space-y-1">
                                    <p className="text-sm font-medium text-slate-700">Admin Note</p>
                                    <p className="text-sm text-slate-600 leading-relaxed">
                                        This could mean that the AI hasn't implemented this page yet. Ask it to implement it in the chat.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                    
                    {/* Ways forward — router links, no full page reload */}
                    <div className="flex flex-col items-center justify-center gap-2 pt-6 sm:flex-row">
                        <button
                            type="button"
                            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
                            className="inline-flex min-h-[44px] items-center px-4 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 transition-colors duration-200"
                        >
                            Go back
                        </button>
                        <Link
                            to={homeTarget.to}
                            className="inline-flex min-h-[44px] items-center px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors duration-200"
                        >
                            {homeTarget.label}
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
/** Unknown page inside a workspace: stays inside the shell (rail + tabs) with a clear way home. */
export function WorkspaceNotFound({ workspace = 'realtor' }) {
    const home = workspace === 'buyer' ? '/my-properties/dashboard' : '/app';
    return (
        <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-[13px] font-medium text-[var(--hs-text-3)]">Page not found</p>
            <h1 className="mt-2 text-[20px] font-semibold text-[var(--hs-text-1)]">This page has moved or no longer exists</h1>
            <p className="mt-2 text-[14px] text-[var(--hs-text-2)]">Use the menu, or go back to your home screen.</p>
            <Link
                to={home}
                className="mt-6 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--hs-text-1)] px-5 text-[14px] font-semibold text-white"
            >
                {workspace === 'buyer' ? 'Buyer home' : 'Realtor home'}
            </Link>
        </div>
    );
}
