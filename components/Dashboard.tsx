
import React, { useMemo, useState } from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    Dot
} from 'recharts';
import type { DataRecord } from '../types';

// --- Formatters & Constants ---
const currencyFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('es-CO');

// PowerBI-like Color Palette (High Contrast for distinct categories)
const COLORS = [
    '#0078D4', // Blue
    '#E66C37', // Orange
    '#217346', // Green
    '#800080', // Purple
    '#D13438', // Red
    '#FFB900', // Yellow
    '#00B7C3', // Teal
    '#E3008C', // Magenta
    '#498205', // Olive
    '#744DA9', // Dark Purple
];

// Monochromatic Blue Palette for Bar Charts
const BLUE_SHADES = [
    '#1e3a8a', // Blue 900
    '#1e40af', // Blue 800
    '#1d4ed8', // Blue 700
    '#2563eb', // Blue 600
    '#3b82f6', // Blue 500
    '#60a5fa', // Blue 400
    '#93c5fd', // Blue 300
    '#bfdbfe', // Blue 200
];

// --- Holiday Logic (Colombia) ---

// Helper to calculate Easter Sunday for a given year (Meeus/Jones/Butcher's algorithm)
const getEasterSunday = (year: number): Date => {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
};

// Add days to a date
const addDays = (date: Date, days: number): Date => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

// Check if a date matches a specific day/month
const isDate = (date: Date, month: number, day: number): boolean => {
    return date.getMonth() === month && date.getDate() === day;
};

// Move date to next Monday if it's not already Monday (Ley Emiliani)
const moveToNextMonday = (date: Date): Date => {
    const day = date.getDay(); // 0 = Sunday, 1 = Monday
    if (day === 1) return date;
    const daysToAdd = day === 0 ? 1 : 8 - day;
    return addDays(date, daysToAdd);
};

const getColombianHoliday = (date: Date): string | null => {
    const year = date.getFullYear();
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); // Strip time

    // 1. Fixed Date Holidays
    if (isDate(d, 0, 1)) return "Año Nuevo"; // Jan 1
    if (isDate(d, 4, 1)) return "Día del Trabajo"; // May 1
    if (isDate(d, 6, 20)) return "Día de la Independencia"; // Jul 20
    if (isDate(d, 7, 7)) return "Batalla de Boyacá"; // Aug 7
    if (isDate(d, 11, 8)) return "Inmaculada Concepción"; // Dec 8
    if (isDate(d, 11, 25)) return "Navidad"; // Dec 25

    // 2. Emiliani Law (Moved to next Monday)
    // Check if current date is the calculated Monday for these holidays
    const checkEmiliani = (month: number, day: number, name: string) => {
        const baseDate = new Date(year, month, day);
        const observedDate = moveToNextMonday(baseDate);
        if (d.getTime() === observedDate.getTime()) return name;
        return null;
    };

    let holiday = checkEmiliani(0, 6, "Reyes Magos"); if (holiday) return holiday;
    holiday = checkEmiliani(2, 19, "San José"); if (holiday) return holiday;
    holiday = checkEmiliani(5, 29, "San Pedro y San Pablo"); if (holiday) return holiday;
    holiday = checkEmiliani(7, 15, "Asunción de la Virgen"); if (holiday) return holiday;
    holiday = checkEmiliani(9, 12, "Día de la Raza"); if (holiday) return holiday;
    holiday = checkEmiliani(10, 1, "Todos los Santos"); if (holiday) return holiday;
    holiday = checkEmiliani(10, 11, "Independencia de Cartagena"); if (holiday) return holiday;

    // 3. Easter Based Holidays
    const easter = getEasterSunday(year);
    
    // Jueves & Viernes Santo (Not moved)
    const juevesSanto = addDays(easter, -3);
    const viernesSanto = addDays(easter, -2);
    if (d.getTime() === juevesSanto.getTime()) return "Jueves Santo";
    if (d.getTime() === viernesSanto.getTime()) return "Viernes Santo";

    // Ascensión (43 days after Easter, moved to Mon -> actually 40 days + move)
    // Ascension is technically Thursday 40 days after Easter. In Colombia, it moves to next Monday (43 days after Easter)
    const ascension = addDays(easter, 43); 
    if (d.getTime() === ascension.getTime()) return "Ascensión del Señor";

    // Corpus Christi (64 days after Easter - Thursday + move = Monday)
    const corpus = addDays(easter, 64);
    if (d.getTime() === corpus.getTime()) return "Corpus Christi";

    // Sagrado Corazón (71 days after Easter - Friday + move = Monday)
    const sagrado = addDays(easter, 71);
    if (d.getTime() === sagrado.getTime()) return "Sagrado Corazón";

    return null;
};

// Helper to determine week of the month (1-5)
const getWeekOfMonth = (date: Date): number => {
    const day = date.getDate();
    return Math.ceil(day / 7);
};


// --- Components ---

const MetricCard: React.FC<{ title: string; value: string; subValue?: string; icon: React.ReactNode; colorClass: string }> = ({ title, value, subValue, icon, colorClass }) => (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200 flex flex-col justify-between h-36 relative overflow-hidden group">
        <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${colorClass} opacity-10 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110`}></div>
        
        <div className="flex justify-between items-start z-10">
            <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">{title}</p>
                <h3 className="text-3xl font-extrabold text-gray-800">{value}</h3>
            </div>
            <div className={`p-3 rounded-lg ${colorClass} bg-opacity-10 text-gray-700`}>
                {icon}
            </div>
        </div>
        {subValue && (
            <div className="mt-4 flex items-center text-sm z-10">
                <span className="text-gray-500 font-medium bg-gray-50 px-2 py-1 rounded-md border border-gray-200">{subValue}</span>
            </div>
        )}
    </div>
);

const CustomTooltip = ({ active, payload, label, type = 'currency' }: any) => {
    if (active && payload && payload.length) {
        const dataPoint = payload[0]?.payload;
        const holidayName = dataPoint?.holidayName;
        const avgTicket = dataPoint?.avgTicket;

        return (
            <div className="bg-white/95 backdrop-blur-sm p-4 border border-gray-200 shadow-2xl rounded-lg text-sm z-50">
                <p className="font-bold text-gray-800 mb-1 border-b pb-1">{label}</p>
                {holidayName && (
                    <div className="mb-2 inline-block bg-orange-100 text-orange-800 text-xs px-2 py-0.5 rounded-full font-semibold border border-orange-200">
                        🎉 Festivo: {holidayName}
                    </div>
                )}
                {payload.map((entry: any, index: number) => (
                    <div key={index} className="flex flex-col gap-1 py-1">
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                                <span className="text-gray-600 font-medium">{entry.name}</span>
                            </div>
                            <span className="text-gray-900 font-bold font-mono">
                                {type === 'currency' 
                                    ? currencyFormatter.format(entry.value) 
                                    : numberFormatter.format(entry.value)}
                            </span>
                        </div>
                        {/* Show Average Ticket if available (Top Cost Centers) */}
                        {avgTicket && (
                             <div className="flex items-center justify-between gap-4 text-xs text-gray-500 pl-4">
                                <span>Ticket Promedio:</span>
                                <span className="font-semibold">{currencyFormatter.format(avgTicket)}</span>
                             </div>
                        )}
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

// Custom Dot for Area Chart to highlight Holidays
const CustomizedDot = (props: any) => {
    const { cx, cy, payload } = props;
    
    if (payload.holidayName) {
        return (
            <svg x={cx - 6} y={cy - 6} width={12} height={12} fill="orange" viewBox="0 0 1024 1024">
                <path d="M512 0C229.23 0 0 229.23 0 512s229.23 512 512 512 512-229.23 512-512S794.77 0 512 0zm0 938.67C276.36 938.67 85.33 747.64 85.33 512S276.36 85.33 512 85.33 938.67 276.36 938.67 512 747.64 938.67 512 938.67z" fill="#EA580C" />
                <circle cx="512" cy="512" r="256" fill="#EA580C" />
            </svg>
        );
    }
    return null; 
};

export const Dashboard: React.FC<{ bancoData: DataRecord[] }> = ({ bancoData }) => {
    const [barChartMetric, setBarChartMetric] = useState<'sales' | 'transactions'>('sales');
    
    // State for Day of Week Filters
    const [weekFilter, setWeekFilter] = useState<string>('all');
    const [customStartDate, setCustomStartDate] = useState<string>('');
    const [customEndDate, setCustomEndDate] = useState<string>('');

    if (bancoData.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-96 bg-white rounded-xl shadow-sm border border-dashed border-gray-300 p-8 text-center animate-fade-in">
                <div className="bg-blue-50 p-4 rounded-full mb-4">
                    <svg className="w-12 h-12 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                </div>
                <h2 className="text-xl font-semibold text-gray-700">Dashboard Vacío</h2>
                <p className="mt-2 text-gray-500 max-w-md">
                    No hay datos para visualizar. Cargue un archivo en la pestaña de Conciliación o ajuste los filtros para ver las métricas.
                </p>
            </div>
        );
    }

    // --- Calculations ---

    const kpiData = useMemo(() => {
        const totalSales = bancoData.reduce((sum, r) => sum + r.valor, 0);
        const totalTx = bancoData.length;
        const avgTicket = totalTx > 0 ? totalSales / totalTx : 0;
        
        // Find Top Franchise
        const franchiseCounts: Record<string, number> = {};
        bancoData.forEach(r => {
            const f = r.franquicia || 'Desconocido';
            franchiseCounts[f] = (franchiseCounts[f] || 0) + r.valor;
        });
        const topFranchise = Object.entries(franchiseCounts).sort((a, b) => b[1] - a[1])[0];

        return {
            totalSales,
            totalTx,
            avgTicket,
            topFranchise: topFranchise ? { name: topFranchise[0], value: topFranchise[1] } : { name: '-', value: 0 }
        };
    }, [bancoData]);

    // Data for Area Chart (Time Series) with Holiday info
    const timeSeriesData = useMemo(() => {
        const grouped: Record<string, any> = {};
        const franchiseTotals: Record<string, number> = {};

        bancoData.forEach(r => {
            const dateKey = r.fecha.toISOString().split('T')[0]; // YYYY-MM-DD
            const franchise = r.franquicia || 'Otros';
            
            franchiseTotals[franchise] = (franchiseTotals[franchise] || 0) + r.valor;

            if (!grouped[dateKey]) {
                // Check for holiday
                const holidayName = getColombianHoliday(r.fecha);
                grouped[dateKey] = { 
                    date: dateKey, 
                    rawDate: r.fecha.getTime(),
                    holidayName: holidayName 
                };
            }
            grouped[dateKey][franchise] = (grouped[dateKey][franchise] || 0) + r.valor;
        });

        const sortedFranchises = Object.keys(franchiseTotals).sort((a, b) => franchiseTotals[a] - franchiseTotals[b]);
        const result = Object.values(grouped).sort((a: any, b: any) => a.rawDate - b.rawDate);
        return { data: result, franchises: sortedFranchises };
    }, [bancoData]);

    // Data for Pie Chart (Share)
    const pieData = useMemo(() => {
        const counts: Record<string, number> = {};
        bancoData.forEach(r => {
            const f = r.franquicia || 'Otros';
            counts[f] = (counts[f] || 0) + r.valor;
        });
        return Object.entries(counts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);
    }, [bancoData]);

    // Data for Bar Chart (Top Cost Centers) - Updated to include Average Ticket
    const barData = useMemo(() => {
        const aggregated: Record<string, { sales: number, count: number }> = {};
        
        bancoData.forEach(r => {
            const cc = r.centro_costos || 'Sin CC';
            if (!aggregated[cc]) aggregated[cc] = { sales: 0, count: 0 };
            aggregated[cc].sales += r.valor;
            aggregated[cc].count += 1;
        });

        return Object.entries(aggregated)
            .map(([name, data]) => ({ 
                name, 
                value: data.sales, 
                avgTicket: data.sales / data.count 
            }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 8);
    }, [bancoData]);

    const barDataTx = useMemo(() => {
        const counts: Record<string, number> = {};
        bancoData.forEach(r => {
            const cc = r.centro_costos || 'Sin CC';
            counts[cc] = (counts[cc] || 0) + 1; 
        });
        return Object.entries(counts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 8); 
    }, [bancoData]);

    const currentBarData = barChartMetric === 'sales' ? barData : barDataTx;

    // Data for Day of Week Analysis with Filters
    const dayOfWeekData = useMemo(() => {
        const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const totals: Record<number, number> = { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0 };
        
        bancoData.forEach(r => {
            // Apply Filters
            let include = true;
            
            if (weekFilter === 'custom') {
                const rDate = r.fecha.toISOString().split('T')[0];
                if (customStartDate && rDate < customStartDate) include = false;
                if (customEndDate && rDate > customEndDate) include = false;
            } else if (weekFilter !== 'all') {
                const weekNum = getWeekOfMonth(r.fecha);
                if (`week${weekNum}` !== weekFilter) include = false;
            }

            if (include) {
                const dayIndex = r.fecha.getDay();
                totals[dayIndex] += r.valor;
            }
        });

        // Order: Sunday (0) to Saturday (6)
        const orderedData = [];
        for (let i = 0; i <= 6; i++) {
            orderedData.push({ 
                name: days[i], 
                value: totals[i], 
                isWeekend: i === 0 || i === 6 
            });
        }

        return orderedData;
    }, [bancoData, weekFilter, customStartDate, customEndDate]);

    return (
        <div className="space-y-6 pb-12 animate-fade-in-up">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-end md:items-center mb-2">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Resumen Financiero</h2>
                    <p className="text-sm text-gray-500 mt-1">Análisis de transacciones y rendimiento</p>
                </div>
                <div className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full font-medium border border-blue-100 mt-2 md:mt-0">
                   {bancoData.length} registros analizados
                </div>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard 
                    title="Ventas Totales"
                    value={currencyFormatter.format(kpiData.totalSales)}
                    subValue="Ingresos Brutos"
                    icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v.01" /></svg>}
                    colorClass="from-green-400 to-emerald-600"
                />
                <MetricCard 
                    title="Transacciones"
                    value={numberFormatter.format(kpiData.totalTx)}
                    subValue="Operaciones"
                    icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>}
                    colorClass="from-blue-400 to-indigo-600"
                />
                <MetricCard 
                    title="Ticket Promedio"
                    value={currencyFormatter.format(kpiData.avgTicket)}
                    subValue="Por Transacción"
                    icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
                    colorClass="from-purple-400 to-violet-600"
                />
                <MetricCard 
                    title="Top Franquicia"
                    value={kpiData.topFranchise.name}
                    subValue={currencyFormatter.format(kpiData.topFranchise.value)}
                    icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>}
                    colorClass="from-orange-400 to-red-500"
                />
            </div>

            {/* Row 2: Sales Over Time (Full Width) */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                    <div>
                        <h3 className="text-lg font-bold text-gray-800">Evolución de Ventas por Franquicia</h3>
                        <p className="text-xs text-gray-500 flex items-center mt-1">
                            <span className="w-2 h-2 rounded-full bg-orange-500 inline-block mr-1"></span>
                            Puntos naranjas indican días festivos en Colombia
                        </p>
                    </div>
                    
                    <div className="flex gap-3 text-xs mt-2 sm:mt-0">
                        {timeSeriesData.franchises.slice(0, 5).map((f, i) => (
                            <div key={f} className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                                <span className="text-gray-500">{f}</span>
                            </div>
                        ))}
                    </div>
                </div>
                
                <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={timeSeriesData.data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                            <defs>
                                {timeSeriesData.franchises.map((franchise, index) => (
                                    <linearGradient key={franchise} id={`color${index}`} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={COLORS[index % COLORS.length]} stopOpacity={0.6}/>
                                        <stop offset="95%" stopColor={COLORS[index % COLORS.length]} stopOpacity={0}/>
                                    </linearGradient>
                                ))}
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                            <XAxis 
                                dataKey="date" 
                                tick={{fontSize: 12, fill: '#9ca3af'}} 
                                tickFormatter={(str) => new Date(str).toLocaleDateString('es-ES', {day: '2-digit', month: 'short'})}
                                axisLine={false}
                                tickLine={false}
                                minTickGap={30}
                            />
                            <YAxis 
                                width={80}
                                tick={{fontSize: 12, fill: '#9ca3af'}} 
                                tickFormatter={(val) => `$${(val / 1000000).toFixed(1)}M`}
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip content={<CustomTooltip type="currency" />} />
                            <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }}/>
                            {timeSeriesData.franchises.map((franchise, index) => (
                                <Area 
                                    key={franchise}
                                    type="monotone" 
                                    dataKey={franchise} 
                                    stackId="1" 
                                    stroke={COLORS[index % COLORS.length]} 
                                    fill={`url(#color${index})`} 
                                    strokeWidth={2}
                                    activeDot={{ r: 6, strokeWidth: 0 }}
                                    dot={<CustomizedDot />}
                                />
                            ))}
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Row 3: Split View (Pie Chart + Top Cost Centers) */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                
                {/* Donut Chart - Market Share */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col lg:col-span-1">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">Participación por Franquicia</h3>
                    <div className="h-96 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={80}
                                    outerRadius={120}
                                    paddingAngle={5}
                                    dataKey="value"
                                    cornerRadius={6}
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="none" />
                                    ))}
                                </Pie>
                                <Tooltip content={<CustomTooltip type="currency" />} />
                                <Legend 
                                    verticalAlign="bottom" 
                                    height={36}
                                    iconSize={10}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Top Cost Centers (Moved Here) */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col lg:col-span-3">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
                        <h3 className="text-lg font-bold text-gray-800">Top Centros de Costo</h3>
                        
                        {/* View Toggle */}
                        <div className="flex bg-gray-100 p-1 rounded-lg self-end sm:self-auto">
                            <button 
                                onClick={() => setBarChartMetric('sales')}
                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all duration-200 ${barChartMetric === 'sales' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Ventas
                            </button>
                            <button 
                                onClick={() => setBarChartMetric('transactions')}
                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all duration-200 ${barChartMetric === 'transactions' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                # Tx
                            </button>
                        </div>
                    </div>

                    <div className="h-96 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={currentBarData}
                                layout="vertical"
                                margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f3f4f6" />
                                <XAxis type="number" hide />
                                <YAxis 
                                    dataKey="name" 
                                    type="category" 
                                    width={220} 
                                    tick={{fontSize: 11, fill: '#4b5563', fontWeight: 500}}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip 
                                    cursor={{fill: '#f9fafb', radius: 4}} 
                                    content={<CustomTooltip type={barChartMetric === 'sales' ? 'currency' : 'number'} />} 
                                />
                                <Bar 
                                    dataKey="value" 
                                    radius={[0, 6, 6, 0]} 
                                    barSize={32}
                                    name={barChartMetric === 'sales' ? 'Ventas' : 'Transacciones'}
                                >
                                    {currentBarData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={BLUE_SHADES[index % BLUE_SHADES.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Row 4: Day of Week (Moved to Bottom & Full Width) */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                    <h3 className="text-lg font-bold text-gray-800">Ventas por Día de la Semana</h3>
                    
                    {/* Week Filters */}
                    <div className="flex flex-wrap gap-2 items-center bg-gray-50 p-2 rounded-lg border border-gray-200">
                        <span className="text-xs font-semibold text-gray-500 uppercase mr-1">Filtrar Periodo:</span>
                        
                        <select 
                            value={weekFilter}
                            onChange={(e) => setWeekFilter(e.target.value)}
                            className="text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 py-1 pl-2 pr-8"
                        >
                            <option value="all">Todo el Periodo</option>
                            <option value="week1">Semana 1 del Mes</option>
                            <option value="week2">Semana 2 del Mes</option>
                            <option value="week3">Semana 3 del Mes</option>
                            <option value="week4">Semana 4 del Mes</option>
                            <option value="week5">Semana 5 del Mes</option>
                            <option value="custom">Rango Personalizado</option>
                        </select>

                        {weekFilter === 'custom' && (
                            <div className="flex items-center gap-2 ml-2 animate-fade-in">
                                <input 
                                    type="date" 
                                    value={customStartDate}
                                    onChange={(e) => setCustomStartDate(e.target.value)}
                                    className="text-xs border-gray-300 rounded px-2 py-1"
                                />
                                <span className="text-gray-400">-</span>
                                <input 
                                    type="date" 
                                    value={customEndDate}
                                    onChange={(e) => setCustomEndDate(e.target.value)}
                                    className="text-xs border-gray-300 rounded px-2 py-1"
                                />
                            </div>
                        )}
                    </div>
                </div>

                <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dayOfWeekData} margin={{ top: 20, right: 10, left: 0, bottom: 0 }} barSize={50}>
                             <defs>
                                <linearGradient id="colorWeekday" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={1}/>
                                    <stop offset="100%" stopColor="#1d4ed8" stopOpacity={1}/>
                                </linearGradient>
                                <linearGradient id="colorWeekend" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#06b6d4" stopOpacity={1}/>
                                    <stop offset="100%" stopColor="#0891b2" stopOpacity={1}/>
                                </linearGradient>
                                <filter id="barShadow" height="130%">
                                    <feGaussianBlur in="SourceAlpha" stdDeviation="3" />
                                    <feOffset dx="2" dy="4" result="offsetblur" />
                                    <feComponentTransfer>
                                        <feFuncA type="linear" slope="0.2" />
                                    </feComponentTransfer>
                                    <feMerge>
                                        <feMergeNode />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                            <XAxis 
                                dataKey="name" 
                                tick={{fontSize: 12, fill: '#6b7280', fontWeight: 600}} 
                                axisLine={false}
                                tickLine={false}
                                dy={10}
                            />
                            <YAxis 
                                tick={{fontSize: 12, fill: '#9ca3af'}} 
                                tickFormatter={(val) => `$${(val / 1000000).toFixed(0)}M`}
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip cursor={{fill: '#f9fafb', radius: 4}} content={<CustomTooltip type="currency" />} />
                            <Bar 
                                dataKey="value" 
                                radius={[10, 10, 0, 0]} 
                                name="Ventas Totales"
                                filter="url(#barShadow)"
                            >
                                {dayOfWeekData.map((entry, index) => (
                                    <Cell 
                                        key={`cell-${index}`} 
                                        fill={entry.isWeekend ? 'url(#colorWeekend)' : 'url(#colorWeekday)'} 
                                    />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
};
