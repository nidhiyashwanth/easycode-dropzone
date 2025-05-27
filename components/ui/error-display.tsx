'use client'

import React from 'react'
import type { FileError } from '@/lib/types'

interface ErrorDisplayProps {
  errors: FileError[]
  onDismiss: () => void
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ errors, onDismiss }) => {
  if (errors.length === 0) return null

  return (
    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h3 className="text-sm font-medium text-red-800 dark:text-red-200 mb-2">
            Upload Errors ({errors.length})
          </h3>
          <div className="space-y-2">
            {errors.map((error, index) => (
              <div key={index} className="text-sm text-red-700 dark:text-red-300">
                <span className="font-medium">{error.file}:</span> {error.message}
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="ml-4 text-red-400 hover:text-red-600 dark:text-red-300 dark:hover:text-red-100"
        >
          <span className="sr-only">Dismiss</span>
          ×
        </button>
      </div>
    </div>
  )
}
