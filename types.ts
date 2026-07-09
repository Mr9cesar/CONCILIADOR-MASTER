
export interface DataRecord {
    id: string; // Unique ID generated for each row
    fecha: Date;
    centro_costos: string;
    franquicia: string;
    valor: number;
    codigo_autorizacion: string;
    originalRow: number;
}

export enum ComparisonStatus {
    MATCH = 'MATCH',
    MISMATCH = 'MISMATCH',
    ONLY_IN_BANCO = 'ONLY_IN_BANCO',
    ONLY_IN_SYSCOM = 'ONLY_IN_SYSCOM',
    POSSIBLE_MATCH = 'POSSIBLE_MATCH',
    AI_MATCH = 'AI_MATCH',
}

export interface ComparisonResult {
    status: ComparisonStatus;
    banco?: DataRecord;
    syscom?: DataRecord;
    mismatchDetails?: string[]; // Array to hold the specific fields that don't match
}

export interface Filters {
    costCenter: string[];
    franquicia: string[];
    startDate: string;
    endDate: string;
    month: string[];
    valor: string;
    codigoAutorizacion: string;
}
