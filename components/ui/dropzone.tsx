'use client'

import React, { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { imageUploadService } from '@/lib/upload'
import type { FileWithPreview, FileError, UploadProgress } from '@/lib/types'

interface DropzoneProps {
  onFilesSelected: (files: FileWithPreview[]) => void
  onFileError?: (errors: FileError[]) => void
  onUploadProgress?: (fileId: string, progress: UploadProgress) => void
  maxFiles?: number
  maxSize?: number
  disabled?: boolean
  autoUpload?: boolean
}

export const Dropzone: React.FC<DropzoneProps> = ({
  onFilesSelected,
  onFileError,
  onUploadProgress,
  maxFiles = 10,
  maxSize = 5 * 1024 * 1024, // 5MB
  disabled = false,
  autoUpload = false
}) => {
  const [isDragActive, setIsDragActive] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)

  // Restrict to only PNG, JPG, and JPEG formats
  const accept = {
    'image/png': ['.png'],
    'image/jpeg': ['.jpg', '.jpeg']
  }

  const allowedExtensions = ['.png', '.jpg', '.jpeg']
  const allowedMimeTypes = ['image/png', 'image/jpeg']

  const generateFileId = () => {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
  }

  const validateFiles = (files: File[]): { validFiles: FileWithPreview[], errors: FileError[] } => {
    const validFiles: FileWithPreview[] = []
    const errors: FileError[] = []

    files.forEach((file) => {
      console.log('[validateFiles] Processing file:')
      console.log('  name:', file.name)
      console.log('  size:', file.size)
      console.log('  type:', file.type)
      console.log('  file object:', file)
      
      const fileErrors: string[] = []

      // Check file size
      if (file.size > maxSize) {
        fileErrors.push(`File size (${(file.size / (1024 * 1024)).toFixed(2)}MB) exceeds maximum allowed size (${Math.round(maxSize / (1024 * 1024))}MB)`)
      }

      // Check file type - more strict validation
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase()
      const isValidExtension = allowedExtensions.includes(fileExtension)
      const isValidMimeType = allowedMimeTypes.includes(file.type.toLowerCase())
      
      console.log('[validateFiles] File validation:')
      console.log('  fileExtension:', fileExtension)
      console.log('  isValidExtension:', isValidExtension)
      console.log('  file.type.toLowerCase():', file.type.toLowerCase())
      console.log('  isValidMimeType:', isValidMimeType)
      console.log('  allowedMimeTypes:', allowedMimeTypes)
      
      if (!isValidExtension || !isValidMimeType) {
        fileErrors.push(`File type "${fileExtension}" is not supported. Only PNG, JPG, and JPEG images are allowed.`)
      }

      // Check for empty files
      if (file.size === 0) {
        fileErrors.push('File is empty')
      }

      if (fileErrors.length > 0) {
        errors.push({
          file: file.name,
          message: fileErrors.join('; ')
        })
      } else {
        // Use Object.assign to properly extend the File object
        const fileWithPreview: FileWithPreview = Object.assign(file, {
          originalFile: file,
          id: generateFileId(),
          status: 'pending' as const,
          preview: URL.createObjectURL(file),
          uploadProgress: 0
        })
        
        console.log('[validateFiles] Created fileWithPreview:')
        console.log('  name:', fileWithPreview.name)
        console.log('  type:', fileWithPreview.type)
        console.log('  id:', fileWithPreview.id)
        console.log('  originalFile type:', fileWithPreview.originalFile?.type)
        console.log('  instanceof File:', fileWithPreview instanceof File)
        
        validFiles.push(fileWithPreview)
      }
    })

    return { validFiles, errors }
  }

  const processFiles = async (files: FileWithPreview[]): Promise<FileWithPreview[]> => {
    setIsProcessing(true)
    
    let processedFiles: FileWithPreview[] = files.map(file => ({
      ...file,
      status: 'processing' as const
    }))
    
    if (autoUpload) {
      // Upload files automatically
      processedFiles = await Promise.all(
        processedFiles.map(async (file) => {
          try {
            const uploadResult = await imageUploadService.uploadImage(
              file.originalFile || file,
              (progress) => {
                if (onUploadProgress) {
                  onUploadProgress(file.id, progress)
                }
              }
            )
            
            if (uploadResult.success) {
              return {
                ...file,
                status: 'success' as const,
                uploadProgress: 100,
                uploadUrl: uploadResult.url
              }
            } else {
              return {
                ...file,
                status: 'error' as const,
                error: uploadResult.error || 'Upload failed'
              }
            }
          } catch (error) {
            return {
              ...file,
              status: 'error' as const,
              error: error instanceof Error ? error.message : 'Upload failed'
            }
          }
        })
      )
    } else {
      // Just mark as ready for upload
      processedFiles = processedFiles.map(file => ({
        ...file,
        status: 'success' as const
      }))
    }
    
    setIsProcessing(false)
    return processedFiles
  }

  const onDrop = useCallback(async (acceptedFiles: File[], rejectedFiles: any[]) => {
    setIsDragActive(false)
    
    if (disabled) return
    
    // Handle rejected files from react-dropzone
    const dropzoneErrors: FileError[] = rejectedFiles.map(({ file, errors }) => ({
      file: file.name,
      message: `File type not supported. Only PNG, JPG, and JPEG images are allowed.`
    }))
    
    // Validate accepted files
    const { validFiles, errors } = validateFiles(acceptedFiles)
    
    // Combine all errors
    const allErrors = [...dropzoneErrors, ...errors]
    
    if (allErrors.length > 0 && onFileError) {
      onFileError(allErrors)
    }
    
    if (validFiles.length > 0) {
      // Process valid files
      const processedFiles = await processFiles(validFiles)
      onFilesSelected(processedFiles)
    }
  }, [onFilesSelected, onFileError, onUploadProgress, disabled, maxSize, autoUpload])

  const {
    getRootProps,
    getInputProps,
    isDragReject,
    fileRejections
  } = useDropzone({
    onDrop,
    accept,
    maxFiles,
    maxSize,
    disabled: disabled || isProcessing,
    onDragEnter: () => setIsDragActive(true),
    onDragLeave: () => setIsDragActive(false)
  })

  return (
    <div
      {...getRootProps()}
      className={`
        relative border-2 border-dashed rounded-lg p-8 text-center transition-all
        ${disabled || isProcessing ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}
        ${isDragActive 
          ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20' 
          : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
        }
        ${isDragReject 
          ? 'border-red-400 bg-red-50 dark:bg-red-900/20' 
          : ''
        }
      `}
    >
      <input {...getInputProps()} disabled={disabled || isProcessing} />
      
      <div className="space-y-4">
        <div className="text-6xl">
          {isProcessing ? (
            <div className="animate-spin text-blue-500">⏳</div>
          ) : isDragActive ? (
            <div className="text-blue-500">📂</div>
          ) : (
            <div className="text-gray-400 dark:text-gray-500">📁</div>
          )}
        </div>
        
        <div className="space-y-2">
          <p className="text-lg font-medium text-gray-700 dark:text-gray-300">
            {isProcessing 
              ? autoUpload ? 'Uploading files...' : 'Processing files...'
              : isDragActive 
                ? 'Drop the images here...' 
                : disabled 
                  ? 'Upload disabled'
                  : 'Drag & drop images here'
            }
          </p>
          
          {!disabled && !isProcessing && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              or click to select files
            </p>
          )}
        </div>
        
        <div className="text-xs text-gray-400 dark:text-gray-500">
          <p>Supported formats: PNG, JPG, JPEG only</p>
          <p>Max file size: {Math.round(maxSize / (1024 * 1024))}MB</p>
          <p>Max files: {maxFiles}</p>
        </div>
      </div>
      
      {isDragReject && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-50 dark:bg-red-900/20 rounded-lg">
          <p className="text-red-600 dark:text-red-400 font-medium">
            Only PNG, JPG, and JPEG images are allowed
          </p>
        </div>
      )}
      
      {isProcessing && (
        <div className="absolute inset-0 flex items-center justify-center bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="text-center space-y-2">
            <div className="animate-spin text-2xl">⏳</div>
            <p className="text-blue-600 dark:text-blue-400 font-medium">
              {autoUpload ? 'Uploading files...' : 'Processing files...'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
