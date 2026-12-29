import React from 'react';
import { apiUrl } from '../api/client';

export default function SiteFooter({ onNavigate }) {
  return (
    <footer className="border-t border-slate-200 dark:border-[#273449] bg-white dark:bg-[#090D18] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
        <div className="col-span-2 md:col-span-1 space-y-3">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-md bg-[#635BDB] dark:bg-[#7567F8] text-white flex items-center justify-center font-bold text-xs">
              S
            </div>
            <span className="font-semibold text-sm">Scoutly AI</span>
          </div>
          <p className="text-slate-500 dark:text-[#94A3B8] leading-relaxed max-w-xs">
            Evidence-grounded B2B research, ML lead scoring, and safe spreadsheet exports.
          </p>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Product</h3>
          <ul className="space-y-2 text-slate-500 dark:text-[#94A3B8]">
            <li><button onClick={() => onNavigate('workspace')} className="hover:text-[#0F172A] dark:hover:text-white">Workspace</button></li>
            <li><button onClick={() => onNavigate('analytics')} className="hover:text-[#0F172A] dark:hover:text-white">Analytics &amp; ML</button></li>
            <li><button onClick={() => onNavigate('services')} className="hover:text-[#0F172A] dark:hover:text-white">Services</button></li>
            <li><button onClick={() => onNavigate('pricing')} className="hover:text-[#0F172A] dark:hover:text-white">Pricing</button></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Resources</h3>
          <ul className="space-y-2 text-slate-500 dark:text-[#94A3B8]">
            <li><button onClick={() => onNavigate('how-it-works')} className="hover:text-[#0F172A] dark:hover:text-white">How It Works</button></li>
            <li><button onClick={() => onNavigate('faq')} className="hover:text-[#0F172A] dark:hover:text-white">Q&amp;A / FAQ</button></li>
            <li><button onClick={() => onNavigate('about')} className="hover:text-[#0F172A] dark:hover:text-white">About &amp; Standards</button></li>
            <li><button onClick={() => onNavigate('reviews')} className="hover:text-[#0F172A] dark:hover:text-white">Reviews &amp; Feedback</button></li>
            <li><a href={apiUrl('/docs')} target="_blank" rel="noreferrer" className="hover:text-[#0F172A] dark:hover:text-white">API Docs (Swagger)</a></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Contact</h3>
          <ul className="space-y-2 text-slate-500 dark:text-[#94A3B8]">
            <li>
              <a
                href="https://github.com/asm59-345/Scoutly-AI--B2B-Research-Data-Scrapper"
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#0F172A] dark:hover:text-white"
              >
                GitHub Repository
              </a>
            </li>
            <li>
              <a
                href="https://github.com/asm59-345/Scoutly-AI--B2B-Research-Data-Scrapper/issues"
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#0F172A] dark:hover:text-white"
              >
                Report an Issue
              </a>
            </li>
            <li><button onClick={() => onNavigate('settings')} className="hover:text-[#0F172A] dark:hover:text-white">System Health</button></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-200 dark:border-[#273449]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>© {new Date().getFullYear()} Scoutly AI</span>
          <span>Source-backed data · No fabricated metrics</span>
        </div>
      </div>
    </footer>
  );
}
