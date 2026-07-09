
import React, { useState, useCallback, useMemo } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { FileUpload } from './components/FileUpload';
import { Filters } from './components/Filters';
import { DataTable } from './components/DataTable';
import { Dashboard } from './components/Dashboard';
import { parseExcelFile } from './services/excelParser';
import type { DataRecord, ComparisonResult, Filters as FiltersType } from './types';
import { ComparisonStatus } from './types';

// Helper optimizado para limpiar códigos
const cleanCode = (code: any): string => {
    if (code === null || code === undefined) return '';
    const str = String(code).trim();
    return str.replace(/\D/g, '').replace(/^0+/, '');
};

const applyFilters = (data: DataRecord[], filters: FiltersType): DataRecord[] => {
    if (!data.length) return [];
    
    const filterValue = filters.valor ? parseFloat(filters.valor.replace(/[^0-9]/g, '')) : null;
    const filterCode = filters.codigoAutorizacion?.trim().toLowerCase();
    const hasCostCenterFilter = filters.costCenter.length > 0;
    const hasFranchiseFilter = filters.franquicia.length > 0;
    const hasMonthFilter = filters.month.length > 0;

    return data.filter(record => {
        if (!record.fecha) return false;

        const recordDateStr = record.fecha.toISOString().split('T')[0];

        if (hasCostCenterFilter && !filters.costCenter.includes(record.centro_costos)) return false;
        if (hasFranchiseFilter && !filters.franquicia.includes(record.franquicia)) return false;
        if (filters.startDate && recordDateStr < filters.startDate) return false;
        if (filters.endDate && recordDateStr > filters.endDate) return false;
        
        if (hasMonthFilter) {
            const recordMonth = record.fecha.getFullYear() + '-' + ('0' + (record.fecha.getMonth() + 1)).slice(-2);
            if (!filters.month.includes(recordMonth)) return false;
        }

        if (filterValue !== null && Math.abs(record.valor - filterValue) > 0.01) return false;

        if (filterCode && !record.codigo_autorizacion.toLowerCase().includes(filterCode)) return false;
        
        return true;
    });
};

const performComparison = (filteredBanco: DataRecord[], filteredSyscom: DataRecord[]): ComparisonResult[] => {
    const results: ComparisonResult[] = [];
    const matchedSyscomIds = new Set<string>();

    const syscomExactMap = new Map<string, DataRecord[]>();
    const syscomSuffixMap = new Map<string, DataRecord[]>();
    const syscomIdentityMap = new Map<string, DataRecord[]>();

    filteredSyscom.forEach(s => {
        const date = s.fecha.toISOString().split('T')[0];
        const code = cleanCode(s.codigo_autorizacion);
        const suffix = code.slice(-4);
        const val = Math.round(s.valor);
        const cc = s.centro_costos.toLowerCase().trim();
        const fr = s.franquicia.toLowerCase().trim();

        const exactKey = `${date}|${code}|${val}`;
        if (!syscomExactMap.has(exactKey)) syscomExactMap.set(exactKey, []);
        syscomExactMap.get(exactKey)!.push(s);

        const suffixKey = `${date}|${suffix}|${val}`;
        if (!syscomSuffixMap.has(suffixKey)) syscomSuffixMap.set(suffixKey, []);
        syscomSuffixMap.get(suffixKey)!.push(s);

        const identityKey = `${date}|${cc}|${fr}|${val}`;
        if (!syscomIdentityMap.has(identityKey)) syscomIdentityMap.set(identityKey, []);
        syscomIdentityMap.get(identityKey)!.push(s);
    });

    const bancoRemaining: DataRecord[] = [];

    // FASE 1: Match Exacto
    filteredBanco.forEach(b => {
        const date = b.fecha.toISOString().split('T')[0];
        const code = cleanCode(b.codigo_autorizacion);
        const val = Math.round(b.valor);
        const exactKey = `${date}|${code}|${val}`;

        const matches = syscomExactMap.get(exactKey);
        const match = matches?.find(s => !matchedSyscomIds.has(s.id));

        if (match) {
            matchedSyscomIds.add(match.id);
            const franchiseMatch = b.franquicia.toLowerCase().trim() === match.franquicia.toLowerCase().trim();
            results.push({
                status: franchiseMatch ? ComparisonStatus.MATCH : ComparisonStatus.MISMATCH,
                banco: b,
                syscom: match,
                mismatchDetails: franchiseMatch ? [] : ['Franquicia']
            });
        } else {
            bancoRemaining.push(b);
        }
    });

    const bancoRemaining2: DataRecord[] = [];

    // FASE 2: Match Sufijo
    bancoRemaining.forEach(b => {
        const date = b.fecha.toISOString().split('T')[0];
        const code = cleanCode(b.codigo_autorizacion);
        const suffix = code.slice(-4);
        const val = Math.round(b.valor);
        const suffixKey = `${date}|${suffix}|${val}`;

        const matches = syscomSuffixMap.get(suffixKey);
        const match = matches?.find(s => !matchedSyscomIds.has(s.id));

        if (match && suffix.length >= 4) {
            matchedSyscomIds.add(match.id);
            const franchiseMatch = b.franquicia.toLowerCase().trim() === match.franquicia.toLowerCase().trim();
            results.push({
                status: franchiseMatch ? ComparisonStatus.MATCH : ComparisonStatus.MISMATCH,
                banco: b,
                syscom: match,
                mismatchDetails: franchiseMatch ? [] : ['Franquicia']
            });
        } else {
            bancoRemaining2.push(b);
        }
    });

    const bancoRemaining3: DataRecord[] = [];

    // FASE 3: Match Ventana
    bancoRemaining2.forEach(b => {
        const code = cleanCode(b.codigo_autorizacion);
        const suffix = code.slice(-4);
        const val = Math.round(b.valor);
        let found = false;

        for (let d = 1; d <= 2; d++) {
            const targetDate = new Date(b.fecha);
            targetDate.setDate(targetDate.getDate() - d);
            const targetDateStr = targetDate.toISOString().split('T')[0];

            const exactKey = `${targetDateStr}|${code}|${val}`;
            const exactMatch = syscomExactMap.get(exactKey)?.find(s => !matchedSyscomIds.has(s.id));

            if (exactMatch) {
                matchedSyscomIds.add(exactMatch.id);
                const franchiseMatch = b.franquicia.toLowerCase().trim() === exactMatch.franquicia.toLowerCase().trim();
                const details = [`Fecha (+${d}d en Banco)`];
                if (!franchiseMatch) details.push('Franquicia');
                results.push({
                    status: franchiseMatch ? ComparisonStatus.MATCH : ComparisonStatus.MISMATCH,
                    banco: b,
                    syscom: exactMatch,
                    mismatchDetails: details
                });
                found = true; break;
            }

            const suffixKey = `${targetDateStr}|${suffix}|${val}`;
            const suffixMatch = syscomSuffixMap.get(suffixKey)?.find(s => !matchedSyscomIds.has(s.id));

            if (suffixMatch && suffix.length >= 4) {
                matchedSyscomIds.add(suffixMatch.id);
                const franchiseMatch = b.franquicia.toLowerCase().trim() === suffixMatch.franquicia.toLowerCase().trim();
                const details = [`Fecha (+${d}d en Banco)`];
                if (!franchiseMatch) details.push('Franquicia');
                results.push({
                    status: franchiseMatch ? ComparisonStatus.MATCH : ComparisonStatus.MISMATCH,
                    banco: b,
                    syscom: suffixMatch,
                    mismatchDetails: details
                });
                found = true; break;
            }
        }
        if (!found) bancoRemaining3.push(b);
    });

    const bancoRemaining4: DataRecord[] = [];

    // FASE 4: Identidad
    bancoRemaining3.forEach(b => {
        const date = b.fecha.toISOString().split('T')[0];
        const cc = b.centro_costos.toLowerCase().trim();
        const fr = b.franquicia.toLowerCase().trim();
        const val = Math.round(b.valor);
        const identityKey = `${date}|${cc}|${fr}|${val}`;

        const matches = syscomIdentityMap.get(identityKey);
        const match = matches?.find(s => !matchedSyscomIds.has(s.id));

        if (match) {
            matchedSyscomIds.add(match.id);
            results.push({
                status: ComparisonStatus.POSSIBLE_MATCH,
                banco: b,
                syscom: match,
                mismatchDetails: ['Código Autorización']
            });
        } else {
            bancoRemaining4.push(b);
        }
    });

    const bancoRemaining5: DataRecord[] = [];

    // FASE 5: Identidad en Ventana
    bancoRemaining4.forEach(b => {
        const cc = b.centro_costos.toLowerCase().trim();
        const fr = b.franquicia.toLowerCase().trim();
        const val = Math.round(b.valor);
        let found = false;

        for (let d = 1; d <= 2; d++) {
            const targetDate = new Date(b.fecha);
            targetDate.setDate(targetDate.getDate() - d);
            const targetDateStr = targetDate.toISOString().split('T')[0];
            const identityKey = `${targetDateStr}|${cc}|${fr}|${val}`;

            const matches = syscomIdentityMap.get(identityKey);
            const match = matches?.find(s => !matchedSyscomIds.has(s.id));

            if (match) {
                matchedSyscomIds.add(match.id);
                results.push({
                    status: ComparisonStatus.POSSIBLE_MATCH,
                    banco: b,
                    syscom: match,
                    mismatchDetails: ['Código y Fecha']
                });
                found = true; break;
            }
        }
        if (!found) bancoRemaining5.push(b);
    });

    // FASE 6: Residuos
    bancoRemaining5.forEach(b => results.push({ status: ComparisonStatus.ONLY_IN_BANCO, banco: b }));
    filteredSyscom.filter(s => !matchedSyscomIds.has(s.id)).forEach(s => results.push({ status: ComparisonStatus.ONLY_IN_SYSCOM, syscom: s }));

    return results;
};

type AiSuggestion = { source: DataRecord; suggestion: DataRecord; reasoning: string; };
const numberFormatter = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 });

const AiSuggestionModal: React.FC<{ suggestion: AiSuggestion | null; onAccept: () => void; onClose: () => void; }> = ({ suggestion, onAccept, onClose }) => {
    if (!suggestion) return null;
    const { source, suggestion: suggestedMatch, reasoning } = suggestion;
    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-center items-center p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="p-8">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">✨ Conciliación Asistida</h2>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl">&times;</button>
                    </div>
                    <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-8 rounded-r-lg">
                        <p className="text-blue-700 italic">"{reasoning}"</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="p-6 border rounded-xl bg-gray-50">
                            <h3 className="font-bold text-gray-700 mb-4 border-b pb-2">Registro Origen</h3>
                            <div className="space-y-1 text-sm">
                                <p><span className="text-gray-500">Fecha:</span> {source.fecha.toLocaleDateString()}</p>
                                <p><span className="text-gray-500">Auth:</span> <span className="font-bold">{source.codigo_autorizacion}</span></p>
                                <p><span className="text-gray-500">Valor:</span> <span className="font-bold">{numberFormatter.format(source.valor)}</span></p>
                            </div>
                        </div>
                        <div className="p-6 border rounded-xl bg-gray-50">
                            <h3 className="font-bold text-gray-700 mb-4 border-b pb-2">Sugerencia Destino</h3>
                            <div className="space-y-1 text-sm">
                                <p><span className="text-gray-500">Fecha:</span> {suggestedMatch.fecha.toLocaleDateString()}</p>
                                <p><span className="text-gray-500">Auth:</span> <span className="font-bold">{suggestedMatch.codigo_autorizacion}</span></p>
                                <p><span className="text-gray-500">Valor:</span> <span className="font-bold">{numberFormatter.format(suggestedMatch.valor)}</span></p>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="px-8 py-4 bg-gray-100 flex justify-end gap-3">
                    <button onClick={onClose} className="px-6 py-2 bg-white text-gray-600 font-bold rounded-lg border">Cerrar</button>
                    <button onClick={onAccept} className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-lg">Confirmar</button>
                </div>
            </div>
        </div>
    );
};

// Mapa de prioridad para el ordenamiento solicitado
const STATUS_PRIORITY: Record<ComparisonStatus, number> = {
    [ComparisonStatus.MISMATCH]: 1,
    [ComparisonStatus.ONLY_IN_BANCO]: 2,
    [ComparisonStatus.ONLY_IN_SYSCOM]: 3,
    [ComparisonStatus.MATCH]: 4,
    [ComparisonStatus.POSSIBLE_MATCH]: 4,
    [ComparisonStatus.AI_MATCH]: 5,
};

const App: React.FC = () => {
    const [bancoData, setBancoData] = useState<DataRecord[]>([]);
    const [syscomData, setSyscomData] = useState<DataRecord[]>([]);
    const [bancoFileName, setBancoFileName] = useState<string>('');
    const [syscomFileName, setSyscomFileName] = useState<string>('');
    const [error, setError] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [filters, setFilters] = useState<FiltersType>({ costCenter: [], franquicia: [], startDate: '', endDate: '', month: [], valor: '', codigoAutorizacion: '' });
    const [statusFilters, setStatusFilters] = useState<ComparisonStatus[]>([]);
    const [aiReconciledPairs, setAiReconciledPairs] = useState<Array<{bancoId: string, syscomId: string}>>([]);
    const [aiSuggestion, setAiSuggestion] = useState<AiSuggestion | null>(null);
    const [aiLoadingRecordId, setAiLoadingRecordId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'conciliacion' | 'dashboard'>('conciliacion');

    const handleFileUpload = useCallback(async (file: File, type: 'banco' | 'syscom') => {
        setIsLoading(true); setError('');
        try {
            const data = await parseExcelFile(file);
            if (type === 'banco') { setBancoData(data); setBancoFileName(file.name); }
            else { setSyscomData(data); setSyscomFileName(file.name); }
        } catch (err: any) { setError(err.message); } finally { setIsLoading(false); }
    }, []);

    const handleFileRemove = (type: 'banco' | 'syscom') => {
        if (type === 'banco') { setBancoData([]); setBancoFileName(''); }
        else { setSyscomData([]); setSyscomFileName(''); }
        setAiReconciledPairs([]);
    };

    const uniqueCostCenters = useMemo(() => [...new Set([...bancoData.map(d => d.centro_costos), ...syscomData.map(d => d.centro_costos)])].filter(Boolean).sort(), [bancoData, syscomData]);
    const uniqueFranchises = useMemo(() => [...new Set([...bancoData.map(d => d.franquicia), ...syscomData.map(d => d.franquicia)])].filter(Boolean).sort(), [bancoData, syscomData]);
    const uniqueMonths = useMemo(() => [...new Set([...bancoData, ...syscomData].map(d => d.fecha.getFullYear() + '-' + ('0' + (d.fecha.getMonth() + 1)).slice(-2)))].sort().reverse(), [bancoData, syscomData]);

    const filteredBancoData = useMemo(() => applyFilters(bancoData, filters), [bancoData, filters]);
    const filteredSyscomData = useMemo(() => applyFilters(syscomData, filters), [syscomData, filters]);

    const comparisonResults = useMemo(() => {
        if (!filteredBancoData.length && !filteredSyscomData.length) return [];
        
        const reconciledIds = new Set([...aiReconciledPairs.map(p => p.bancoId), ...aiReconciledPairs.map(p => p.syscomId)]);
        const bancoForComparison = filteredBancoData.filter(r => !reconciledIds.has(r.id));
        const syscomForComparison = filteredSyscomData.filter(r => !reconciledIds.has(r.id));
        
        const baseResults = performComparison(bancoForComparison, syscomForComparison);
        
        const aiMatchedResults: ComparisonResult[] = aiReconciledPairs.map(pair => {
            const b = bancoData.find(r => r.id === pair.bancoId);
            const s = syscomData.find(r => r.id === pair.syscomId);
            if (!b || !s) return null;
            return { status: ComparisonStatus.AI_MATCH, banco: b, syscom: s };
        }).filter((r): r is ComparisonResult => r !== null);

        const allResults = [...aiMatchedResults, ...baseResults];

        // ORDENAMIENTO PERSONALIZADO SOLICITADO
        return allResults.sort((a, b) => {
            // Primero por Prioridad de Estado
            const priorityDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
            if (priorityDiff !== 0) return priorityDiff;

            // Luego por Fecha (Creciente)
            const dateA = a.banco?.fecha || a.syscom?.fecha || new Date(0);
            const dateB = b.banco?.fecha || b.syscom?.fecha || new Date(0);
            return dateA.getTime() - dateB.getTime();
        });
    }, [filteredBancoData, filteredSyscomData, aiReconciledPairs, bancoData, syscomData]);

    const summary = useMemo(() => comparisonResults.reduce((acc, result) => {
        acc[result.status] = (acc[result.status] || 0) + 1;
        return acc;
    }, {} as Record<ComparisonStatus, number>), [comparisonResults]);

    const displayedResults = useMemo(() => statusFilters.length === 0 ? comparisonResults : comparisonResults.filter(r => statusFilters.includes(r.status)), [comparisonResults, statusFilters]);
    
    const totals = useMemo(() => displayedResults.reduce((acc, r) => {
        if (r.banco) acc.banco += r.banco.valor;
        if (r.syscom) acc.syscom += r.syscom.valor;
        return acc;
    }, { banco: 0, syscom: 0 }), [displayedResults]);

    const handleAiMatch = useCallback(async (record: DataRecord, type: 'banco' | 'syscom') => {
        setAiLoadingRecordId(record.id); setError('');
        try {
            const candidates = comparisonResults
                .filter(r => type === 'banco' ? (r.status === ComparisonStatus.ONLY_IN_SYSCOM && r.syscom) : (r.status === ComparisonStatus.ONLY_IN_BANCO && r.banco))
                .map(r => type === 'banco' ? r.syscom! : r.banco!);
            if (candidates.length === 0) { setError('No hay registros candidatos.'); return; }
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            const prompt = `Analiza: ${JSON.stringify(record)}. Cruza con: ${JSON.stringify(candidates.slice(0, 30))}. Responde JSON con bestMatchId y reasoning.`;
            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: { bestMatchId: { type: Type.STRING }, reasoning: { type: Type.STRING } },
                        required: ['bestMatchId', 'reasoning']
                    },
                },
            });
            const result = JSON.parse(response.text.trim());
            const bestMatch = candidates.find(c => c.id === result.bestMatchId);
            if (bestMatch) setAiSuggestion({ source: record, suggestion: bestMatch, reasoning: result.reasoning });
            else setError("La IA no encontró un cruce.");
        } catch (err) { setError("Error con la IA."); } finally { setAiLoadingRecordId(null); }
    }, [comparisonResults]);

    return (
        <div className="min-h-screen bg-gray-50 p-4 sm:p-6 md:p-8 font-sans">
            <div className="max-w-screen-2xl mx-auto">
                <div className="bg-white rounded-2xl shadow-xl p-8 mb-8 text-center md:text-left flex flex-col md:flex-row justify-between items-center border-b-4 border-blue-600">
                    <div>
                        <h1 className="text-4xl font-black text-gray-900 tracking-tight">Conciliador <span className="text-blue-600">Master</span></h1>
                        <p className="text-gray-500 font-medium">Standard Energy Company S.A. • Auditoría Cronológica</p>
                    </div>
                </div>
                
                {error && <div className="bg-red-50 border-l-4 border-red-500 p-5 mb-8 text-red-700 font-bold rounded-r-xl">{error}</div>}

                <Filters filters={filters} onFilterChange={setFilters} uniqueCostCenters={uniqueCostCenters} uniqueFranchises={uniqueFranchises} uniqueMonths={uniqueMonths} />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                    <FileUpload title="Base Banco" onFileUpload={f => handleFileUpload(f, 'banco')} onFileRemove={() => handleFileRemove('banco')} fileName={bancoFileName} isLoading={isLoading} />
                    <FileUpload title="Base Syscom" onFileUpload={f => handleFileUpload(f, 'syscom')} onFileRemove={() => handleFileRemove('syscom')} fileName={syscomFileName} isLoading={isLoading} />
                </div>

                <div className="flex gap-2 bg-gray-200 p-1 rounded-xl mb-8 w-fit">
                    <button onClick={() => setActiveTab('conciliacion')} className={`px-8 py-3 rounded-lg font-bold ${activeTab === 'conciliacion' ? 'bg-white text-blue-600' : 'text-gray-500'}`}>Conciliación</button>
                    <button onClick={() => setActiveTab('dashboard')} className={`px-8 py-3 rounded-lg font-bold ${activeTab === 'dashboard' ? 'bg-white text-blue-600' : 'text-gray-500'}`}>Dashboard</button>
                </div>

                {activeTab === 'conciliacion' && (
                    <div className="animate-in fade-in duration-500">
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
                            {[
                                { st: ComparisonStatus.MATCH, color: 'bg-emerald-500', label: 'Coincide' },
                                { st: ComparisonStatus.AI_MATCH, color: 'bg-cyan-500', label: 'IA Cruce' },
                                { st: ComparisonStatus.MISMATCH, color: 'bg-amber-500', label: 'Diferencia' },
                                { st: ComparisonStatus.POSSIBLE_MATCH, color: 'bg-violet-600', label: 'Posible' },
                                { st: ComparisonStatus.ONLY_IN_BANCO, color: 'bg-blue-600', label: 'Solo Banco' },
                                { st: ComparisonStatus.ONLY_IN_SYSCOM, color: 'bg-rose-600', label: 'Solo Syscom' },
                            ].map(item => (
                                <div key={item.st} onClick={() => setStatusFilters(prev => prev.includes(item.st) ? prev.filter(x => x !== item.st) : [...prev, item.st])} className={`${item.color} p-5 rounded-2xl text-white shadow-xl cursor-pointer ${statusFilters.includes(item.st) ? 'ring-4 ring-gray-400' : ''}`}>
                                    <p className="text-[10px] font-black uppercase opacity-75">{item.label}</p>
                                    <p className="text-3xl font-black">{summary[item.st] || 0}</p>
                                </div>
                            ))}
                        </div>
                        <AiSuggestionModal suggestion={aiSuggestion} onAccept={() => { if (aiSuggestion) { setAiReconciledPairs(p => [...p, { bancoId: aiSuggestion.source.id, syscomId: aiSuggestion.suggestion.id }]); setAiSuggestion(null); } }} onClose={() => setAiSuggestion(null)} />
                        <DataTable results={displayedResults} bancoDuplicates={new Set()} syscomDuplicates={new Set()} totals={totals} handleAiMatch={handleAiMatch} aiLoadingRecordId={aiLoadingRecordId} />
                    </div>
                )}
                {activeTab === 'dashboard' && <Dashboard bancoData={filteredBancoData} />}
            </div>
        </div>
    );
};

export default App;
