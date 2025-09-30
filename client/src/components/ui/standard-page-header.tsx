
import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Search, Filter, Printer } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";

interface StandardPageHeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  fromDate?: Date;
  toDate?: Date;
  onFromDateChange?: (date: Date | undefined) => void;
  onToDateChange?: (date: Date | undefined) => void;
  onFilter?: () => void;
  onPrint?: () => void;
  showDateFilter?: boolean;
  showSearch?: boolean;
  className?: string;
}

export function StandardPageHeader({
  title,
  subtitle,
  children,
  searchValue,
  onSearchChange,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  onFilter,
  onPrint,
  showDateFilter = true,
  showSearch = true,
  className = ""
}: StandardPageHeaderProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight truncate">{title}</h1>
          {subtitle && (
            <p className="text-muted-foreground mt-1">{subtitle}</p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          {children}
        </div>
      </div>

      {/* Filters */}
      {(showSearch || showDateFilter) && (
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4 p-4 bg-muted/50 rounded-lg">
          {showSearch && (
            <div className="relative w-full lg:max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search..."
                value={searchValue || ""}
                onChange={(e) => onSearchChange?.(e.target.value)}
                className="pl-10"
              />
            </div>
          )}

          {showDateFilter && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 w-full lg:w-auto">
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <DatePicker
                  date={fromDate}
                  onDateChange={onFromDateChange}
                  placeholder="From date"
                  className="w-full sm:w-40"
                />
                <DatePicker
                  date={toDate}
                  onDateChange={onToDateChange}
                  placeholder="To date"
                  className="w-full sm:w-40"
                />
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                {onFilter && (
                  <Button onClick={onFilter} size="sm" className="flex-1 sm:flex-none">
                    <Filter className="h-4 w-4 mr-2" />
                    Filter
                  </Button>
                )}
                {onPrint && (
                  <Button onClick={onPrint} variant="outline" size="sm" className="flex-1 sm:flex-none">
                    <Printer className="h-4 w-4 mr-2" />
                    Print
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
