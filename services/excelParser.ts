import type { WorkBook, WorkSheet } from 'xlsx';
import type { DataRecord } from '../types';

// This function is needed because XLSX can parse dates as numbers (days since 1900)
const excelDateToJSDate = (serial: number): Date => {
    const utc_days = Math.floor(serial - 25569);
    const utc_value = utc_days * 86400;
    const date_info = new Date(utc_value * 1000);

    const fractional_day = serial - Math.floor(serial) + 0.0000001;

    let total_seconds = Math.floor(86400 * fractional_day);

    const seconds = total_seconds % 60;
    total_seconds -= seconds;

    const hours = Math.floor(total_seconds / (60 * 60));
    const minutes = Math.floor(total_seconds / 60) % 60;

    // By creating the date from UTC components, we avoid timezone-related shifts
    // that could incorrectly push a date to the previous day (e.g., Oct 1st becoming Sep 30th).
    return new Date(date_info.getUTCFullYear(), date_info.getUTCMonth(), date_info.getUTCDate(), hours, minutes, seconds);
}


export const parseExcelFile = (file: File): Promise<DataRecord[]> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event: ProgressEvent<FileReader>) => {
            if (!event.target?.result) {
                return reject(new Error("Error al leer el archivo."));
            }
            try {
                const data = new Uint8Array(event.target.result as ArrayBuffer);
                const workbook: WorkBook = (window as any).XLSX.read(data, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet: WorkSheet = workbook.Sheets[sheetName];
                const jsonData: any[] = (window as any).XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
                
                if (jsonData.length < 2) {
                    resolve([]);
                    return;
                }
                
                const normalizeHeader = (h: any) => {
                    if (h === null || h === undefined) return '';
                    return h.toString()
                        .trim()
                        .toLowerCase()
                        // Normalize accents (e.g., ó -> o)
                        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                        // Replace multiple spaces/non-alphanumeric chars with a single space
                        .replace(/[^a-z0-9]+/g, ' ')
                        .trim();
                };
                
                const headers = (jsonData[0] as any[]).map(normalizeHeader);
                
                // Map of canonical field names to possible header names in the Excel file
                const headerVariations: { [key: string]: string[] } = {
                    fecha: ['fecha', 'date', 'fecha de transaccion', 'fecha operacion', 'fecha de canje', 'fecha de compensacion'],
                    centro_costos: ['centro de costos', 'centro de costo', 'cc', 'centro costos', 'codigo establecimiento'],
                    franquicia: ['franquicia', 'descripcion', 'description', 'tipo tarjeta'],
                    valor: ['valor', 'monto', 'importe', 'total', 'amount', 'valor total', 'valor compra', 'valor neto'],
                    codigo_autorizacion: ['codigo autorizacion', 'codigo de autorizacion', 'autorizacion', 'referencia', 'auth code']
                };

                const requiredFields = Object.keys(headerVariations);
                const fieldHeaderMap: { [key: string]: string | undefined } = {};
                
                // Find the actual header name for each required field
                for (const field of requiredFields) {
                    const variations = headerVariations[field];
                    const foundHeader = headers.find(h => variations.includes(h));
                    if (foundHeader) {
                        fieldHeaderMap[field] = foundHeader;
                    }
                }

                const missingFields = requiredFields.filter(field => !fieldHeaderMap[field]);
                if (missingFields.length > 0) {
                    const userFacingMissing = missingFields.map(f => headerVariations[f][0]);
                    const foundHeadersString = headers.filter(h => h).join(', '); // Show non-empty headers found
                    const errorMessage = `Faltan las siguientes columnas requeridas: ${userFacingMissing.join(', ')}. Las columnas encontradas en el archivo son: [${foundHeadersString}]. Por favor, verifique los nombres de los encabezados.`;
                    return reject(new Error(errorMessage));
                }

                const dataRows = jsonData.slice(1);

                const parsedData: DataRecord[] = dataRows.map((rowArray: any[], index) => {
                    const rowObject: any = {};
                    headers.forEach((header, i) => {
                         if (header) { // Only map cells that have a header
                            rowObject[header] = rowArray[i];
                        }
                    });
                    
                    const fechaValue = rowObject[fieldHeaderMap.fecha!];
                    let fecha: Date;
                    if (typeof fechaValue === 'number') {
                        fecha = excelDateToJSDate(fechaValue);
                    } else if (typeof fechaValue === 'string' && fechaValue.trim()) {
                        fecha = new Date(fechaValue);
                    } else {
                        fecha = new Date('invalid'); // Will result in NaN time
                    }

                    if (isNaN(fecha.getTime())) {
                        console.warn(`Fecha inválida en la fila ${index + 2}: `, fechaValue);
                    }
                    
                    const valorValue = rowObject[fieldHeaderMap.valor!];
                    const valor = typeof valorValue === 'string' ? parseFloat(valorValue.replace(/[^0-9.-]+/g,"")) : parseFloat(valorValue);
                    
                    if (isNaN(valor)) {
                         console.warn(`Valor inválido en la fila ${index + 2}: `, valorValue);
                    }
                    
                    const codigoAuth = rowObject[fieldHeaderMap.codigo_autorizacion!]?.toString() || '';

                    return {
                        id: `${file.name}-row-${index}`,
                        fecha: fecha,
                        centro_costos: rowObject[fieldHeaderMap.centro_costos!]?.toString() || '',
                        franquicia: rowObject[fieldHeaderMap.franquicia!]?.toString() || '',
                        valor: isNaN(valor) ? 0 : valor,
                        codigo_autorizacion: codigoAuth,
                        originalRow: index + 2,
                    };
                }).filter(record => record.codigo_autorizacion && !isNaN(record.fecha.getTime()));
                
                resolve(parsedData);
            } catch (e) {
                console.error("Error al analizar el archivo de Excel:", e);
                reject(e);
            }
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
    });
};