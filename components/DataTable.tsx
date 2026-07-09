
import React from 'react';
import type { ComparisonResult, DataRecord } from '../types';
import { ComparisonStatus } from '../types';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface DataTableProps {
    results: ComparisonResult[];
    bancoDuplicates: Set<string>;
    syscomDuplicates: Set<string>;
    totals: {
        banco: number;
        syscom: number;
    };
    handleAiMatch: (record: DataRecord, type: 'banco' | 'syscom') => void;
    aiLoadingRecordId: string | null;
}

const statusConfig = {
    [ComparisonStatus.MATCH]: {
        bgColor: 'bg-green-100',
        textColor: 'text-green-800',
        hexColor: '#10b981', // emerald-500
        rgbColor: [16, 185, 129],
        label: 'Coincide'
    },
    [ComparisonStatus.MISMATCH]: {
        bgColor: 'bg-yellow-100',
        textColor: 'text-yellow-800',
        hexColor: '#f59e0b', // amber-500
        rgbColor: [245, 158, 11],
        label: 'Diferencia'
    },
    [ComparisonStatus.ONLY_IN_BANCO]: {
        bgColor: 'bg-blue-100',
        textColor: 'text-blue-800',
        hexColor: '#2563eb', // blue-600
        rgbColor: [37, 99, 235],
        label: 'Solo Banco'
    },
    [ComparisonStatus.ONLY_IN_SYSCOM]: {
        bgColor: 'bg-red-100',
        textColor: 'text-red-800',
        hexColor: '#e11d48', // rose-600
        rgbColor: [225, 29, 72],
        label: 'Solo Syscom'
    },
    [ComparisonStatus.POSSIBLE_MATCH]: {
        bgColor: 'bg-purple-100',
        textColor: 'text-purple-800',
        hexColor: '#7c3aed', // violet-600
        rgbColor: [124, 58, 237],
        label: 'Posible Coincidencia'
    },
    [ComparisonStatus.AI_MATCH]: {
        bgColor: 'bg-cyan-100',
        textColor: 'text-cyan-800',
        hexColor: '#06b6d4', // cyan-500
        rgbColor: [6, 182, 212],
        label: 'Coincidencia IA'
    },
};

const numberFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
});

const DataCells: React.FC<{ 
    record: DataRecord;
    recordType: 'banco' | 'syscom';
    statusLabel: string; 
    status: ComparisonStatus;
    isMismatch: boolean; 
    isDuplicate: boolean;
    isPossibleMatch: boolean;
    handleAiMatch: (record: DataRecord, type: 'banco' | 'syscom') => void;
    aiLoadingRecordId: string | null;
    isLast?: boolean; 
}> = ({ record, recordType, statusLabel, status, isMismatch, isDuplicate, isPossibleMatch, handleAiMatch, aiLoadingRecordId, isLast = false }) => {
    const { bgColor, textColor } = statusConfig[status];
    const isAiCandidate = status === ComparisonStatus.ONLY_IN_BANCO || status === ComparisonStatus.ONLY_IN_SYSCOM;
    const isLoading = aiLoadingRecordId === record.id;
    
    return (
    <>
        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">{record.fecha.toLocaleDateString('es-ES')}</td>
        <td className={`px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-800 rounded-md transition-colors ${isDuplicate ? 'bg-red-200 text-red-900 font-bold' : ''} ${isPossibleMatch ? 'bg-purple-200 text-purple-900 font-bold' : ''}`}>
            {record.codigo_autorizacion}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">{record.franquicia}</td>
        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">{record.centro_costos}</td>
        <td className={`px-4 py-3 whitespace-nowrap text-sm font-semibold ${isMismatch ? 'text-red-600' : 'text-gray-900'}`}>
            {numberFormatter.format(record.valor)}
        </td>
        <td className={`px-4 py-3 whitespace-nowrap ${isLast ? '' : 'border-r border-gray-200'}`}>
            <div className="flex items-center gap-2">
                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${bgColor.replace('100', '200')} ${textColor}`}>
                    {statusLabel}
                </span>
                {isAiCandidate && (
                     <button 
                        onClick={() => handleAiMatch(record, recordType)} 
                        disabled={isLoading}
                        className="p-1 rounded-full text-blue-600 hover:bg-blue-100 disabled:text-gray-400 disabled:cursor-wait transition-colors"
                        title="Buscar coincidencia con IA"
                    >
                        {isLoading ? (
                           <svg className="animate-spin h-4 w-4 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 15m0 0l-.813.904M9 15l.813.904M9 15l-.813-.904M12 12l.813-.904M12 12l-.813-.904M12 12l.813.904M12 12l-.813.904M12 21l.813-.904M12 21l-.813-.904M12 21l.813.904M12 21l-.813-.904M3 9l.813-.904M3 9l-.813-.904M3 9l.813.904M3 9l-.813-.904M21 9l.813-.904M21 9l-.813-.904M21 9l.813.904M21 9l-.813-.904M15 3l.813-.904M15 3l-.813-.904M15 3l.813.904M15 3l-.813-.904M15 15l.813-.904M15 15l-.813-.904M15 15l.813.904M15 15l-.813-.904" /></svg>
                        )}
                    </button>
                )}
            </div>
        </td>
    </>
)};

const PlaceholderCells: React.FC<{ isLast?: boolean }> = ({ isLast = false }) => (
     <td colSpan={6} className={`bg-gray-50/50 ${isLast ? '' : 'border-r border-gray-200'}`}></td>
);


export const DataTable: React.FC<DataTableProps> = ({ results, bancoDuplicates, syscomDuplicates, totals, handleAiMatch, aiLoadingRecordId }) => {
    
    const headers = [
        "Fecha", "Código Autorización", "Franquicia", "Centro de Costo", "Valor", "Estado"
    ];

    const exportToExcel = () => {
        const wb = XLSX.utils.book_new();

        const summaryData = Object.values(ComparisonStatus).map(status => {
            const count = results.filter(r => r.status === status).length;
            const bancoTotal = results.filter(r => r.status === status && r.banco).reduce((acc, r) => acc + (r.banco?.valor || 0), 0);
            const syscomTotal = results.filter(r => r.status === status && r.syscom).reduce((acc, r) => acc + (r.syscom?.valor || 0), 0);
            return {
                Estado: statusConfig[status].label,
                Cantidad: count,
                'Total Banco': bancoTotal,
                'Total Syscom': syscomTotal
            };
        });
        summaryData.push({
            Estado: 'TOTAL GENERAL',
            Cantidad: results.length,
            'Total Banco': totals.banco,
            'Total Syscom': totals.syscom
        });
        const wsResumen = XLSX.utils.json_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, wsResumen, "Resumen");

        const detailData = results.map(r => ({
            'Fecha Banco': r.banco?.fecha.toLocaleDateString() || '',
            'Auth Banco': r.banco?.codigo_autorizacion || '',
            'Franquicia Banco': r.banco?.franquicia || '',
            'CC Banco': r.banco?.centro_costos || '',
            'Valor Banco': r.banco?.valor || 0,
            'Estado': statusConfig[r.status].label,
            'Fecha Syscom': r.syscom?.fecha.toLocaleDateString() || '',
            'Auth Syscom': r.syscom?.codigo_autorizacion || '',
            'Franquicia Syscom': r.syscom?.franquicia || '',
            'CC Syscom': r.syscom?.centro_costos || '',
            'Valor Syscom': r.syscom?.valor || 0,
        }));
        const wsDetalle = XLSX.utils.json_to_sheet(detailData);
        XLSX.utils.book_append_sheet(wb, wsDetalle, "Detalle Conciliacion");

        XLSX.writeFile(wb, `Conciliacion_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportToPdf = () => {
        const doc = new jsPDF('l', 'mm', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();

        // Logo / Title Header
        doc.setFillColor(37, 99, 235); // Blue 600
        doc.rect(0, 0, pageWidth, 40, 'F');

        doc.setFontSize(24);
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.text("CONCILIADOR MASTER", 14, 20);
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.text("Standard Energy Company S.A. | Reporte de Auditoría Cronológica", 14, 28);
        
        doc.text(`Generado: ${new Date().toLocaleString()}`, pageWidth - 14, 28, { align: 'right' });

        // Totals boxes - Styled like the web app
        let startX = 14;
        const boxWidth = 44;
        const boxHeight = 22;

        Object.values(ComparisonStatus).forEach((status, i) => {
            const count = results.filter(r => r.status === status).length;
            const config = statusConfig[status];
            
            // Draw Box
            doc.setFillColor(config.rgbColor[0], config.rgbColor[1], config.rgbColor[2]);
            doc.roundedRect(startX, 45, boxWidth - 4, boxHeight, 3, 3, 'F');
            
            // Text inside box
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(7);
            doc.setFont("helvetica", "bold");
            doc.text(config.label.toUpperCase(), startX + 3, 52);
            
            doc.setFontSize(14);
            doc.text(count.toString(), startX + 3, 62);
            
            startX += boxWidth;
        });

        // Totals Summary Line
        doc.setFillColor(243, 244, 246);
        doc.rect(14, 72, pageWidth - 28, 12, 'F');
        doc.setTextColor(31, 41, 55);
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text(`VALOR TOTAL BANCO: ${numberFormatter.format(totals.banco)}`, 20, 80);
        doc.text(`VALOR TOTAL SYSCOM: ${numberFormatter.format(totals.syscom)}`, pageWidth / 2 + 10, 80);

        // Main Table
        const tableBody = results.map(r => [
            r.banco?.fecha.toLocaleDateString() || '-',
            r.banco?.codigo_autorizacion || '-',
            numberFormatter.format(r.banco?.valor || 0),
            statusConfig[r.status].label,
            r.syscom?.fecha.toLocaleDateString() || '-',
            r.syscom?.codigo_autorizacion || '-',
            numberFormatter.format(r.syscom?.valor || 0)
        ]);

        autoTable(doc, {
            startY: 88,
            head: [['F. BANCO', 'AUTH BANCO', 'VAL. BANCO', 'ESTADO', 'F. SYSCOM', 'AUTH SYSCOM', 'VAL. SYSCOM']],
            body: tableBody,
            theme: 'grid',
            headStyles: { 
                fillColor: [37, 99, 235], 
                textColor: [255, 255, 255], 
                fontSize: 9, 
                halign: 'center',
                fontStyle: 'bold'
            },
            bodyStyles: { 
                fontSize: 8, 
                cellPadding: 3,
                textColor: [55, 65, 81]
            },
            columnStyles: {
                2: { halign: 'right', fontStyle: 'bold' },
                3: { halign: 'center', fontStyle: 'bold' },
                6: { halign: 'right', fontStyle: 'bold' }
            },
            didParseCell: (data: any) => {
                if (data.section === 'body' && data.column.index === 3) {
                    const statusText = data.cell.text[0];
                    const statusObj = Object.values(statusConfig).find(s => s.label === statusText);
                    if (statusObj) {
                        data.cell.styles.textColor = statusObj.rgbColor;
                    }
                }
            },
            // Footer with Totals in the table itself
            foot: [[
                '', 'TOTAL CONSOLIDADO', numberFormatter.format(totals.banco), 
                '', 
                '', 'TOTAL CONSOLIDADO', numberFormatter.format(totals.syscom)
            ]],
            footStyles: {
                fillColor: [229, 231, 235],
                textColor: [31, 41, 55],
                fontSize: 9,
                fontStyle: 'bold',
                halign: 'right'
            }
        });

        // Add Page Numbers
        const pageCount = (doc as any).internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(150);
            doc.text(`Página ${i} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
        }

        doc.save(`Reporte_Auditoria_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="bg-white rounded-b-lg shadow-md overflow-hidden">
            {/* Toolbar Export */}
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Exportar Resultados
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={exportToExcel}
                        className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-bold transition-all shadow-lg hover:shadow-xl active:scale-95 text-sm"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        Excel
                    </button>
                    <button 
                        onClick={exportToPdf}
                        className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg font-bold transition-all shadow-lg hover:shadow-xl active:scale-95 text-sm"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                        Reporte PDF
                    </button>
                </div>
            </div>

            <div className="overflow-auto max-h-[70vh]">
                <table className="min-w-full table-fixed">
                    <thead className="bg-gray-100 sticky top-0 z-10">
                        <tr>
                            <th colSpan={6} scope="colgroup" className="px-4 py-3 text-center text-lg font-semibold text-gray-800 border-b-2 border-gray-300 border-r">
                                Banco
                            </th>
                            <th colSpan={6} scope="colgroup" className="px-4 py-3 text-center text-lg font-semibold text-gray-800 border-b-2 border-gray-300">
                                Syscom
                            </th>
                        </tr>
                        <tr>
                            {headers.map((h, i) => (
                                <th key={`banco-header-${i}`} scope="col" className={`px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200 ${i === 5 ? 'border-r' : ''}`}>{h}</th>
                            ))}
                            {headers.map((h, i) => (
                                <th key={`syscom-header-${i}`} scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {results.length === 0 ? (
                            <tr>
                                <td colSpan={12} className="px-6 py-12 text-center text-sm text-gray-500">
                                    No hay datos para mostrar. Comience subiendo los archivos de Banco y Syscom.
                                </td>
                            </tr>
                        ) : (
                            results.map((result) => {
                                const { banco, syscom, status, mismatchDetails } = result;
                                const config = statusConfig[status];
                                const isMismatch = status === ComparisonStatus.MISMATCH;
                                const isPossibleMatch = status === ComparisonStatus.POSSIBLE_MATCH;

                                let bancoStatusLabel = config.label;
                                let syscomStatusLabel = config.label;

                                if (isMismatch && mismatchDetails?.length) {
                                    bancoStatusLabel = mismatchDetails.map(detail => `${detail} incorrecto`).join('; ');

                                    syscomStatusLabel = mismatchDetails.map(detail => {
                                        let expected = '';
                                        if (banco) {
                                            switch (detail) {
                                                case 'Valor':
                                                    expected = numberFormatter.format(banco.valor);
                                                    break;
                                                case 'Franquicia':
                                                    expected = banco.franquicia;
                                                    break;
                                                case 'Centro de Costo':
                                                    expected = banco.centro_costos;
                                                    break;
                                            }
                                        }
                                        return `${detail} incorrecto (Esperado: ${expected})`;
                                    }).join('; ');
                                }
                                
                                const isBancoDuplicate = !!(banco && bancoDuplicates.has(banco.codigo_autorizacion));
                                const isSyscomDuplicate = !!(syscom && syscomDuplicates.has(syscom.codigo_autorizacion));

                                return (
                                    <tr key={banco?.id || syscom?.id} className={`${config.bgColor} hover:bg-opacity-70 transition-colors`}>
                                        {banco ? (
                                            <DataCells record={banco} recordType="banco" statusLabel={bancoStatusLabel} status={status} isMismatch={isMismatch} isDuplicate={isBancoDuplicate} isPossibleMatch={isPossibleMatch} handleAiMatch={handleAiMatch} aiLoadingRecordId={aiLoadingRecordId} />
                                        ) : (
                                            <PlaceholderCells />
                                        )}
                                        {syscom ? (
                                            <DataCells record={syscom} recordType="syscom" statusLabel={syscomStatusLabel} status={status} isMismatch={isMismatch} isDuplicate={isSyscomDuplicate} isPossibleMatch={isPossibleMatch} handleAiMatch={handleAiMatch} aiLoadingRecordId={aiLoadingRecordId} isLast />
                                        ) : (
                                            <PlaceholderCells isLast />
                                        )}
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                    <tfoot className="bg-gray-200 sticky bottom-0 z-10">
                        <tr className="border-t-2 border-gray-400">
                            {/* Banco Totals */}
                            <td colSpan={4} className="px-4 py-3 text-right font-bold text-gray-800 text-sm uppercase">Total Banco</td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-gray-900">
                                {numberFormatter.format(totals.banco)}
                            </td>
                            <td className="px-4 py-3 border-r border-gray-300"></td>

                            {/* Syscom Totals */}
                            <td colSpan={4} className="px-4 py-3 text-right font-bold text-gray-800 text-sm uppercase">Total Syscom</td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-gray-900">
                                {numberFormatter.format(totals.syscom)}
                            </td>
                            <td></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
};
