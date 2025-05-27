export interface FileWithPreview extends File {
  preview?: string
  id: string
  status: 'pending' | 'processing' | 'uploading' | 'success' | 'error'
  error?: string
  uploadProgress?: number
  uploadUrl?: string
  originalFile?: File
}

export interface FileError {
  file: string
  message: string
}

export interface UploadProgress {
  fileId: string
  progress: number
  status: 'uploading' | 'success' | 'error'
  url?: string
  error?: string
}

export interface UploadResult {
  success: boolean
  url?: string
  error?: string
}
