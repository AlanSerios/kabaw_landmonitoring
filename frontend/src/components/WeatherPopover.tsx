"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CloudSun, Wind, Drop, Thermometer } from '@phosphor-icons/react';
import { useAppStore } from '@/store';

export default function WeatherPopover() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedBaseId, setSelectedBaseId] = useState<string | null>(null);
  const { mainLocation, monitoredBases, primaryBaseId } = useAppStore();

  const defaultBase = monitoredBases.find(b => b.id === primaryBaseId) || (monitoredBases.length > 0 ? monitoredBases[0] : mainLocation);
  const activeBase = selectedBaseId ? monitoredBases.find(b => b.id === selectedBaseId) : defaultBase;

  const [weatherData, setWeatherData] = useState<{
    currentTemp: number;
    windSpeed: number;
    humidity: number;
    condition: string;
    forecast: { day: string; temp: string; code: number }[];
  } | null>(null);

  useEffect(() => {
    setWeatherData(null);
    if (!activeBase) return;
    
    let isMounted = true;
    async function fetchWeather() {
      try {
        // @ts-ignore
        const { lat, lng } = activeBase;
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,weather_code&timezone=auto`);
        const data = await res.json();
        
        if (!isMounted) return;

        if (!res.ok || !data.current || !data.daily) throw new Error("Weather unavailable");
        const code = data.current.weather_code;
        const condition = code <= 1 ? "Clear sky" : code <= 3 ? "Cloudy" : code >= 95 ? "Thunderstorm" : code >= 51 ? "Rain / showers" : "Fog";
        const forecast = data.daily.time.slice(1, 4).map((date: string, index: number) => ({
          day: new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")),
          temp: Number.isFinite(data.daily.temperature_2m_max[index + 1]) ? `${Math.round(data.daily.temperature_2m_max[index + 1])}°C` : "—",
          code: data.daily.weather_code[index + 1],
        }));
        setWeatherData({ currentTemp: Math.round(data.current.temperature_2m), windSpeed: Math.round(data.current.wind_speed_10m), humidity: Math.round(data.current.relative_humidity_2m), condition, forecast });
      } catch (err) {
        if (isMounted) setWeatherData(null);
        console.error("Weather unavailable", err);
      }
    }
    
    fetchWeather();
    return () => { isMounted = false; };
  }, [activeBase, monitoredBases.length]);

  const getWeatherIcon = (code: number) => {
    if (code === 0) return <CloudSun weight="duotone" className="w-4 h-4 text-orange-400" />;
    if (code >= 1 && code <= 3) return <CloudSun weight="duotone" className="w-4 h-4 text-sky-400" />;
    if (code >= 51 && code <= 67) return <Drop weight="duotone" className="w-4 h-4 text-blue-400" />;
    if (code >= 80 && code <= 82) return <Drop weight="duotone" className="w-4 h-4 text-sky-500" />;
    return <Thermometer weight="duotone" className="w-4 h-4 text-orange-500" />;
  };

  return (
    <div 
      className="relative flex items-center"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <div className="flex items-center gap-2 px-3 py-2 bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-full border border-slate-200/50 dark:border-slate-700/50 shadow-sm cursor-pointer hover:bg-white dark:hover:bg-slate-800 transition-colors duration-300">
        <CloudSun weight="duotone" className="w-4 h-4 text-sky-500" />
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
          {weatherData ? `${weatherData.currentTemp}°C` : '—'}
        </span>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute top-full right-0 mt-3 w-64 bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-xl overflow-hidden z-[9999]"
          >
            <div className="p-4 border-b border-slate-200/50 dark:border-slate-800/50 bg-gradient-to-br from-sky-50 to-white dark:from-slate-800 dark:to-slate-900">
              {monitoredBases.length > 1 && (
                <div className="flex p-0.5 bg-slate-100 dark:bg-slate-800/80 backdrop-blur-sm rounded-full mb-3.5 w-full border border-slate-200/20">
                  {monitoredBases.map((base) => {
                    const isSelected = (selectedBaseId || (defaultBase as any)?.id) === base.id;
                    return (
                      <button
                        key={base.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBaseId(base.id);
                        }}
                        className={`flex-1 py-1 text-[9px] font-black uppercase tracking-wider rounded-full transition-all duration-300 truncate px-2 ${
                          isSelected
                            ? "bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm"
                            : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                        }`}
                      >
                        {base.name.split(',')[0]}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-black text-slate-900 dark:text-white truncate max-w-[140px]">
                    {activeBase?.name || 'Cebu City'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    {weatherData?.condition || 'Partly Cloudy'}
                  </p>
                </div>
                <CloudSun weight="duotone" className="w-10 h-10 text-sky-500" />
              </div>
              <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white tracking-tighter">
                {weatherData?.currentTemp ?? '28'}°<span className="text-xl text-slate-400">C</span>
              </div>
            </div>

            <div className="p-3 grid grid-cols-2 gap-2 border-b border-slate-200/50 dark:border-slate-800/50">
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <Wind className="w-4 h-4 text-slate-400" />
                <div className="flex flex-col">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Wind</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {weatherData?.windSpeed ?? 12} km/h
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <Drop className="w-4 h-4 text-slate-400" />
                <div className="flex flex-col">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Humidity</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {weatherData?.humidity ?? 65}%
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-white dark:bg-slate-900">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-1">3-Day Forecast</p>
              <div className="space-y-1">
                {weatherData?.forecast.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{item.day}</span>
                    <div className="flex items-center gap-2">
                      {getWeatherIcon(item.code)}
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 w-8 text-right">
                        {item.temp}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
