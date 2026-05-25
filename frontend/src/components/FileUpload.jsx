import { useCallback, useState } from 'react';
import { Upload, FileText, X, Loader2 } from 'lucide-react';
import { uploadDocument } from '../services/api';

export default function FileUpload({ sessionId, disabled }) {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = useCallback(async (fileList) => {
    if (!sessionId || uploading) return;

    const validExts = ['.pdf', '.docx', '.xlsx'];
    const newFiles = Array.from(fileList).filter((f) => {
      const ext = f.name.substring(f.name.lastIndexOf('.')).toLowerCase();
      return validExts.includes(ext);
    });

    if (newFiles.length === 0) return;

    setUploading(true);
    for (const file of newFiles) {
      try {
        await uploadDocument(sessionId, file);
        setFiles((prev) => [...prev, { name: file.name, status: 'uploaded' }]);
      } catch (err) {
        setFiles((prev) => [...prev, { name: file.name, status: 'error', error: err.message }]);
      }
    }
    setUploading(false);
  }, [sessionId, uploading]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1.5">
        Upload Documents
      </label>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-lg p-3 text-center transition-colors ${
          dragOver ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
        } ${disabled || !sessionId ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <input
          type="file"
          accept=".pdf,.docx,.xlsx"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
          id="file-upload"
          disabled={disabled || !sessionId}
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          {uploading ? (
            <Loader2 className="w-5 h-5 mx-auto text-blue-500 animate-spin" />
          ) : (
            <Upload className="w-5 h-5 mx-auto text-gray-400" />
          )}
          <p className="text-[11px] text-gray-500 mt-1">
            {sessionId ? 'Drop PDF, DOCX, or XLSX files' : 'Start research first'}
          </p>
        </label>
      </div>

      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((file, i) => (
            <li key={i} className="flex items-center gap-1.5 text-[11px]">
              <FileText className="w-3 h-3 text-gray-400" />
              <span className={`flex-1 truncate ${file.status === 'error' ? 'text-red-500' : 'text-gray-600'}`}>
                {file.name}
              </span>
              <button onClick={() => removeFile(i)} className="text-gray-300 hover:text-gray-500">
                <X className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
