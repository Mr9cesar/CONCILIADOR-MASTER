
import React, { useState, useRef, useEffect } from 'react';
import type { Filters as FiltersType } from '../types';

interface FiltersProps {
    filters: FiltersType;
    onFilterChange: (filters: FiltersType) => void;
    uniqueCostCenters: string[];
    uniqueFranchises: string[];
    uniqueMonths: string[];
}

const MultiSelectDropdown: React.FC<{
    label: string;
    options: string[];
    selected: string[];
    onChange: (selected: string[]) => void;
    displayFormatter?: (value: string) => string;
}> = ({ label, options, selected, onChange, displayFormatter = (v) => v }) => {
    const [isOpen, setIsOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [wrapperRef]);
    
    const handleSelect = (option: string) => {
        const newSelected = selected.includes(option)
            ? selected.filter(item => item !== option)
            : [...selected, option];
        onChange(newSelected);
    };

    const displayValue = selected.length === 0
        ? `Todos`
        : selected.length === 1
            ? displayFormatter(selected[0])
            : `${selected.length} seleccionados`;

    return (
        <div className="relative" ref={wrapperRef}>
            <label className="block text-sm font-medium text-gray-700">{label}</label>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="mt-1 block w-full pl-3 pr-10 py-2 text-left bg-white text-base border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
            >
                <span className="truncate">{displayValue}</span>
                <span className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M10 3a1 1 0 01.707.293l3 3a1 1 0 01-1.414 1.414L10 5.414 7.707 7.707a1 1 0 01-1.414-1.414l3-3A1 1 0 0110 3zm-3.707 9.293a1 1 0 011.414 0L10 14.586l2.293-2.293a1 1 0 011.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                </span>
            </button>
            {isOpen && (
                <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
                    {options.map(option => (
                        <div key={option}
                             onClick={() => handleSelect(option)}
                             className="cursor-pointer select-none relative py-2 pl-10 pr-4 text-gray-900 hover:bg-blue-100"
                        >
                            <span className={`font-normal block truncate ${selected.includes(option) ? 'font-semibold' : ''}`}>
                                {displayFormatter(option)}
                            </span>
                            {selected.includes(option) && (
                                <span className="text-blue-600 absolute inset-y-0 left-0 flex items-center pl-3">
                                    <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};


export const Filters: React.FC<FiltersProps> = ({ filters, onFilterChange, uniqueCostCenters, uniqueFranchises, uniqueMonths }) => {
    
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        onFilterChange({ ...filters, [e.target.name]: e.target.value });
    };

    const handleValorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value.replace(/[^0-9]/g, '');
        if (rawValue === '') {
            onFilterChange({ ...filters, valor: '' });
            return;
        }
        try {
            const numberValue = parseInt(rawValue, 10);
            const formattedValue = new Intl.NumberFormat('es-CO', {
                style: 'currency',
                currency: 'COP',
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
            }).format(numberValue);

            onFilterChange({ ...filters, valor: formattedValue });
        } catch (error) {
            console.error("Could not format number", error);
            onFilterChange({ ...filters, valor: rawValue });
        }
    };

    const handleReset = () => {
        onFilterChange({ costCenter: [], franquicia: [], month: [], startDate: '', endDate: '', valor: '', codigoAutorizacion: '' });
    };

    const formatMonthForDisplay = (monthStr: string): string => {
        const [year, month] = monthStr.split('-');
        // Use a date in the middle of the month to avoid timezone issues.
        const date = new Date(parseInt(year), parseInt(month) - 1, 15);
        return date.toLocaleString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    };

    return (
        <div className="bg-white p-4 rounded-lg shadow-md mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                <MultiSelectDropdown
                    label="Centro de Costos"
                    options={uniqueCostCenters}
                    selected={filters.costCenter}
                    onChange={(newSelected) => onFilterChange({ ...filters, costCenter: newSelected })}
                />
                
                <MultiSelectDropdown
                    label="Franquicia"
                    options={uniqueFranchises}
                    selected={filters.franquicia}
                    onChange={(newSelected) => onFilterChange({ ...filters, franquicia: newSelected })}
                />
                
                <MultiSelectDropdown
                    label="Mes"
                    options={uniqueMonths}
                    selected={filters.month}
                    onChange={(newSelected) => onFilterChange({ ...filters, month: newSelected })}
                    displayFormatter={formatMonthForDisplay}
                />

                <div>
                    <label htmlFor="startDate" className="block text-sm font-medium text-gray-700">Fecha Desde</label>
                    <input
                        type="date"
                        id="startDate"
                        name="startDate"
                        value={filters.startDate}
                        onChange={handleChange}
                        className="mt-1 block w-full pl-3 pr-2 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                    />
                </div>
                
                <div>
                    <label htmlFor="endDate" className="block text-sm font-medium text-gray-700">Fecha Hasta</label>
                    <input
                        type="date"
                        id="endDate"
                        name="endDate"
                        value={filters.endDate}
                        onChange={handleChange}
                        className="mt-1 block w-full pl-3 pr-2 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                    />
                </div>
                
                <div>
                    <label htmlFor="valor" className="block text-sm font-medium text-gray-700">Valor</label>
                    <input
                        type="text"
                        id="valor"
                        name="valor"
                        value={filters.valor}
                        onChange={handleValorChange}
                        placeholder="Ej: $ 10.000"
                        className="mt-1 block w-full pl-3 pr-2 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                    />
                </div>

                <div>
                    <label htmlFor="codigoAutorizacion" className="block text-sm font-medium text-gray-700">Código de Autorización</label>
                    <input
                        type="text"
                        id="codigoAutorizacion"
                        name="codigoAutorizacion"
                        value={filters.codigoAutorizacion}
                        onChange={handleChange}
                        placeholder="Buscar por código"
                        className="mt-1 block w-full pl-3 pr-2 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                    />
                </div>
                
                <div className="flex items-end">
                    <button
                        onClick={handleReset}
                        className="w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
                    >
                        Limpiar Filtros
                    </button>
                </div>
            </div>
        </div>
    );
};
