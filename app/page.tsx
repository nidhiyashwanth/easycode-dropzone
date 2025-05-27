'use client'

import React, { useState, useEffect } from 'react'
import { Dropzone } from '@/components/ui/dropzone'
import { ErrorDisplay } from '@/components/ui/error-display'
import { imageUploadService } from '@/lib/upload'
import { testConnection } from '@/lib/supabase'
import type { FileWithPreview, FileError, UploadProgress } from '@/lib/types'

export default function Home() {
  const [selectedFiles, setSelectedFiles] = useState<FileWithPreview[]>([])
  const [errors, setErrors] = useState<FileError[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'testing' | 'connected' | 'failed'>('testing')
  const [uploadedImages, setUploadedImages] = useState<Array<{ name: string; url: string; size?: number; created_at?: string }>>([])
  const [isLoadingImages, setIsLoadingImages] = useState(false)
  const [showUploadedImages, setShowUploadedImages] = useState(true)

  useEffect(() => {
    const checkConnection = async () => {
      const isConnected = await testConnection()
      setConnectionStatus(isConnected ? 'connected' : 'failed')
      
      // Load uploaded images if connection is successful
      if (isConnected) {
        loadUploadedImages()
      }
    }
    checkConnection()
  }, [])

  const loadUploadedImages = async () => {
    setIsLoadingImages(true)
    try {
      const result = await imageUploadService.getUploadedImages()
      if (result.success) {
        setUploadedImages(result.images)
      } else {
        console.error('Failed to load uploaded images')
      }
    } catch (error) {
      console.error('Error loading uploaded images:', error)
    } finally {
      setIsLoadingImages(false)
    }
  }

  const handleDeleteUploadedImage = async (fileName: string) => {
    if (!confirm(`Are you sure you want to delete ${fileName}?`)) {
      return
    }
    
    const success = await imageUploadService.deleteUploadedImage(fileName)
    if (success) {
      setUploadedImages(prev => prev.filter(img => img.name !== fileName))
    } else {
      setErrors(prev => [...prev, {
        file: fileName,
        message: 'Failed to delete image'
      }])
    }
  }

  const handleFilesSelected = (files: FileWithPreview[]) => {
    console.log('[handleFilesSelected] Received files:', files)
    setSelectedFiles(prev => [...prev, ...files])
  }

  const handleFileError = (fileErrors: FileError[]) => {
    setErrors(prev => [...prev, ...fileErrors])
  }

  const handleUploadProgress = (fileId: string, progress: UploadProgress) => {
    console.log(`[handleUploadProgress] fileId: ${fileId}, progress:`, progress)
    setSelectedFiles(prev => prev.map(file => {
      if (file.id === fileId) {
        return {
          ...file,
          status: progress.status === 'uploading' ? 'uploading' : progress.status,
          uploadProgress: progress.progress,
          uploadUrl: progress.url,
          error: progress.error
        }
      }
      return file
    }))
  }

  const dismissErrors = () => {
    setErrors([])
  }

  const removeFile = (index: number) => {
    setSelectedFiles(prev => {
      const newFiles = prev.filter((_, i) => i !== index)
      // Clean up object URLs to prevent memory leaks
      const fileToRemove = prev[index]
      if (fileToRemove.preview) {
        URL.revokeObjectURL(fileToRemove.preview)
      }
      return newFiles
    })
  }

  const clearAllFiles = () => {
    // Clean up all object URLs
    selectedFiles.forEach(file => {
      if (file.preview) {
        URL.revokeObjectURL(file.preview)
      }
    })
    setSelectedFiles([])
  }

  const uploadAllFiles = async () => {
    const filesToUpload = selectedFiles.filter(file => file.status === 'success')
    console.log('[uploadAllFiles] Files to upload:', filesToUpload)
    
    if (filesToUpload.length === 0) {
      console.log('[uploadAllFiles] No files ready for upload')
      return
    }

    setIsUploading(true)

    try {
      // Mark files as uploading
      setSelectedFiles(prev => prev.map(file => 
        filesToUpload.some(f => f.id === file.id) 
          ? { ...file, status: 'uploading' as const, uploadProgress: 0 }
          : file
      ))

      console.log(`[uploadAllFiles] Marked files as uploading. filesToUpload:`, filesToUpload)

      const successfulUploads: string[] = []

      // Upload files one by one for better progress tracking
      for (const file of filesToUpload) {
        console.log('[uploadAllFiles] Starting upload for file:', file.name)
        
        const result = await imageUploadService.uploadImage(
          file,
          (progress) => handleUploadProgress(file.id, progress)
        )

        console.log(`[uploadAllFiles] uploadImage result for file:`, file.name, result)

        if (!result.success) {
          console.log(`[uploadAllFiles] Upload failed for file:`, file.name, result.error)
          setSelectedFiles(prev => prev.map(f => 
            f.id === file.id 
              ? { ...f, status: 'error' as const, error: result.error }
              : f
          ))
        } else {
          // Track successful uploads for removal
          successfulUploads.push(file.id)
        }
      }

      // Reload uploaded images after successful uploads
      if (successfulUploads.length > 0) {
        // Refresh the uploaded images list
        setTimeout(() => {
          loadUploadedImages()
        }, 1000)
        
        setTimeout(() => {
          setSelectedFiles(prev => {
            const filesToRemove = prev.filter(file => successfulUploads.includes(file.id))
            // Clean up object URLs to prevent memory leaks
            filesToRemove.forEach(file => {
              if (file.preview) {
                URL.revokeObjectURL(file.preview)
              }
            })
            // Return files that weren't successfully uploaded
            return prev.filter(file => !successfulUploads.includes(file.id))
          })
          
          console.log(`[uploadAllFiles] Removed ${successfulUploads.length} successfully uploaded files`)
        }, 2000) // Wait 2 seconds to show success state before removing
      }

    } catch (error) {
      console.log(`[uploadAllFiles] Caught error:`, error)
      console.error('Upload error:', error)
      setErrors(prev => [...prev, {
        file: 'Upload Process',
        message: error instanceof Error ? error.message : 'Unknown upload error'
      }])
    } finally {
      setIsUploading(false)
    }
  }

  const getStatusColor = (status: FileWithPreview['status']) => {
    switch (status) {
      case 'success':
        return 'border-green-200 dark:border-green-700 bg-green-50 dark:bg-green-900/20'
      case 'error':
        return 'border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/20'
      case 'processing':
      case 'uploading':
        return 'border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20'
      default:
        return 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
    }
  }

  const getStatusIcon = (status: FileWithPreview['status']) => {
    switch (status) {
      case 'success':
        return <span className="text-green-500">✓</span>
      case 'error':
        return <span className="text-red-500">✗</span>
      case 'processing':
      case 'uploading':
        return <span className="text-blue-500 animate-spin">⏳</span>
      default:
        return <span className="text-gray-400">⏱</span>
    }
  }

  const readyToUploadCount = selectedFiles.filter(file => file.status === 'success').length
  const uploadedCount = selectedFiles.filter(file => file.status === 'success' && file.uploadUrl).length

  return (
    <div className="min-h-screen p-8 bg-background">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold text-foreground">
            Image Upload
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            Drag and drop images or click to select files
          </p>
          
          {/* Connection Status */}
          <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm ${
            connectionStatus === 'connected' 
              ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
              : connectionStatus === 'failed'
              ? 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400'
              : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400'
          }`}>
            {connectionStatus === 'testing' && '🔄 Testing connection...'}
            {connectionStatus === 'connected' && '✅ Connected to Supabase'}
            {connectionStatus === 'failed' && '❌ Connection failed - Check console'}
          </div>
        </div>

        {/* Uploaded Images Gallery */}
        {connectionStatus === 'connected' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-foreground">
                Already Uploaded ({uploadedImages.length})
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowUploadedImages(!showUploadedImages)}
                  className="px-3 py-1 text-sm bg-gray-500 hover:bg-gray-600 text-white rounded-md transition-colors"
                >
                  {showUploadedImages ? 'Hide' : 'Show'}
                </button>
                <button
                  onClick={loadUploadedImages}
                  disabled={isLoadingImages}
                  className="px-3 py-1 text-sm bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white rounded-md transition-colors"
                >
                  {isLoadingImages ? 'Loading...' : 'Refresh'}
                </button>
              </div>
            </div>
            
            {showUploadedImages && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                {uploadedImages.map((image) => (
                  <div
                    key={image.name}
                    className="relative rounded-lg border border-gray-200 dark:border-gray-700 p-2 space-y-2 bg-white dark:bg-gray-800"
                  >
                    <div className="aspect-square relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-700">
                      <img
                        src={image.url}
                        alt={image.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate" title={image.name}>
                        {image.name}
                      </p>
                      {image.size && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {(image.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      )}
                      {image.created_at && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(image.created_at).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    
                    <button
                      onClick={() => handleDeleteUploadedImage(image.name)}
                      className="absolute top-1 right-1 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs flex items-center justify-center transition-colors"
                      title="Delete image"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            
            {showUploadedImages && uploadedImages.length === 0 && !isLoadingImages && (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                No images uploaded yet
              </div>
            )}
            
            {isLoadingImages && (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                Loading images...
              </div>
            )}
          </div>
        )}

        <Dropzone 
          onFilesSelected={handleFilesSelected} 
          onFileError={handleFileError}
          onUploadProgress={handleUploadProgress}
          autoUpload={false}
          disabled={connectionStatus !== 'connected'}
        />

        <ErrorDisplay errors={errors} onDismiss={dismissErrors} />

        {selectedFiles.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-foreground">
                Selected Files ({selectedFiles.length})
              </h2>
              <div className="flex gap-2">
                {readyToUploadCount > 0 && connectionStatus === 'connected' && (
                  <button
                    onClick={uploadAllFiles}
                    disabled={isUploading}
                    className="px-4 py-2 text-sm bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white rounded-md transition-colors"
                  >
                    {isUploading ? 'Uploading...' : `Upload ${readyToUploadCount} Files`}
                  </button>
                )}
                <button
                  onClick={clearAllFiles}
                  className="px-4 py-2 text-sm bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
                >
                  Clear All
                </button>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className={`relative rounded-lg border p-4 space-y-3 ${getStatusColor(file.status)}`}
                >
                  <div className="absolute top-2 left-2 w-6 h-6 flex items-center justify-center">
                    {getStatusIcon(file.status)}
                  </div>
                  
                  <div className="aspect-square relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-700">
                    {(file.preview || file.uploadUrl) && (
                      <img
                        src={file.uploadUrl || file.preview}
                        alt={file.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  
                  {file.status === 'uploading' && file.uploadProgress !== undefined && (
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div 
                        className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${file.uploadProgress}%` }}
                      />
                    </div>
                  )}
                  
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                    {file.status === 'uploading' && (
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        Uploading... {file.uploadProgress || 0}%
                      </p>
                    )}
                    {file.uploadUrl && (
                      <p className="text-xs text-green-600 dark:text-green-400">
                        ✓ Uploaded successfully
                      </p>
                    )}
                    {file.status === 'error' && file.error && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {file.error}
                      </p>
                    )}
                  </div>
                  
                  <button
                    onClick={() => removeFile(index)}
                    className="absolute top-2 right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs flex items-center justify-center transition-colors"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
