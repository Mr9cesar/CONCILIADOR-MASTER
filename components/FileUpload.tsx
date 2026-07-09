
import React, { useRef, useState } from 'react';

interface FileUploadProps {
    title: string;
    onFileUpload: (file: File) => void;
    onFileRemove: () => void;
    fileName: string;
    isLoading: boolean;
}

export const FileUpload: React.FC<FileUploadProps> = ({ title, onFileUpload, onFileRemove, fileName, isLoading }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onFileUpload(file);
        }
        // Reset input value to allow re-uploading the same file
        if (event.target) {
            event.target.value = '';
        }
    };

    const handleClick = () => {
        if (!isLoading) {
            inputRef.current?.click();
        }
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (!isLoading) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDragging(false);

        if (isLoading) return;
        
        const file = event.dataTransfer.files?.[0];
        if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) {
            onFileUpload(file);
        }
    };
    
    const dropzoneClasses = `flex justify-center items-center w-full px-6 py-4 border-2 border-dashed rounded-md transition-colors ${
        isLoading 
            ? 'cursor-not-allowed bg-gray-100' 
            : 'cursor-pointer hover:border-blue-500 hover:bg-gray-50'
    } ${
        isDragging 
            ? 'border-blue-600 bg-blue-50' 
            : 'border-gray-300'
    }`;

    return (
        <div className="bg-white p-6 rounded-lg shadow-md flex flex-col justify-between">
            <div>
                <h2 className="text-xl font-semibold text-gray-700 mb-4">{title}</h2>
                <div 
                    onClick={handleClick} 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={dropzoneClasses}
                    aria-disabled={isLoading}
                    style={{ display: fileName ? 'none' : 'flex' }}
                >
                    <div className="space-y-1 text-center">
                        <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                            <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <p className="text-sm text-gray-600">
                            <span className="font-medium text-blue-600">Haz clic para subir</span> o arrastra y suelta
                        </p>
                        <p className="text-xs text-gray-500">XLSX, XLS</p>
                    </div>
                    <input ref={inputRef} type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileChange} disabled={isLoading} />
                </div>
            </div>
            {fileName && (
                <div className="mt-4 text-sm text-gray-700 bg-gray-100 p-3 rounded-md flex items-center justify-between">
                    <div>
                        <span className="font-medium">Archivo: </span>{fileName}
                    </div>
                    <button 
                        onClick={onFileRemove} 
                        className="text-gray-500 hover:text-red-600 transition-colors disabled:opacity-50"
                        aria-label="Remover archivo"
                        disabled={isLoading}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
};
