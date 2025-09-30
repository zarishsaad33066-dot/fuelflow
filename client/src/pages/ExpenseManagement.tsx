import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/contexts/CurrencyContext";
import { apiRequest } from "@/lib/api";
import { Plus, Download, Edit, Trash2, Eye, Filter } from "lucide-react";
import { StandardPageHeader } from "@/components/ui/standard-page-header";
import { StandardTableContainer } from "@/components/ui/standard-table-container";
import { StandardDateFilter } from "@/components/ui/standard-date-filter";
import { generateEnhancedPrintTemplate, globalPrintDocument } from "@/lib/printUtils";
import { Combobox } from "@/components/ui/combobox";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { ResponsiveContainer } from "@/components/ui/responsive-container";
import { Badge } from "@/components/ui/badge";
import { EyeIcon } from "lucide-react";

interface Expense {
  id: string;
  description: string;
  amount: string;
  accountId?: string;
  paymentMethod: string;
  expenseDate: string;
  receiptNumber?: string;
  vendorName?: string;
  notes?: string;
  stationId: string;
  userId: string;
  createdAt: string;
  account?: {
    id: string;
    code: string;
    name: string;
    type: string;
    parentAccountId?: string;
    parentAccount?: {
      name: string;
      code: string;
    };
  };
  category?: string;
}

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
  parentAccountId?: string;
  parentAccount?: {
    name: string;
    code: string;
  };
  childAccounts?: Account[];
}

const expenseSchema = z.object({
  accountId: z.string().min(1, "Account is required"),
  amount: z.string().min(1, "Amount is required").refine((val) => parseFloat(val) > 0, "Amount must be greater than 0"),
  description: z.string().min(1, "Description is required"),
  notes: z.string().optional(),
  expenseDate: z.string().min(1, "Expense date is required"),
  receiptNumber: z.string().optional(),
});

export default function ExpenseManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { formatCurrency, currencyConfig } = useCurrency();
  const [searchTerm, setSearchTerm] = useState("");
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);
  const [filteredExpenses, setFilteredExpenses] = useState<Expense[]>([]);
  const [open, setOpen] = useState(false);
  const [editExpenseId, setEditExpenseId] = useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      accountId: "",
      amount: "",
      description: "",
      notes: "",
      expenseDate: new Date().toISOString().split('T')[0],
      receiptNumber: "",
    },
  });

  const createExpenseMutation = useMutation({
    mutationFn: async (data: any) => {
      const expenseData = {
        ...data,
        stationId: user?.stationId,
        userId: user?.id,
        currencyCode: currencyConfig.code,
      };
      const response = await apiRequest("POST", "/api/expenses", expenseData);
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch (parseError) {
          console.error("Failed to parse error response:", parseError);
        }
        throw new Error(errorMessage);
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Expense recorded",
        description: "Expense has been recorded successfully",
      });
      setOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/expenses", user?.stationId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to record expense",
        variant: "destructive",
      });
    },
  });

  const updateExpenseMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const expenseData = {
        description: data.description,
        amount: parseFloat(data.amount).toString(),
        accountId: data.accountId,
        expenseDate: data.expenseDate,
        receiptNumber: data.receiptNumber || "",
        notes: data.notes || "",
        currencyCode: currencyConfig.code,
      };

      const response = await apiRequest("PUT", `/api/expenses/${id}`, expenseData);
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch (parseError) {
          console.error("Failed to parse error response:", parseError);
        }
        throw new Error(errorMessage);
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Expense updated",
        description: "Expense has been updated successfully",
      });
      setEditExpenseId(null);
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/expenses", user?.stationId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update expense",
        variant: "destructive",
      });
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/expenses/${id}`);
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch (parseError) {
          console.error("Failed to parse error response:", parseError);
        }
        throw new Error(errorMessage);
      }
    },
    onSuccess: () => {
      toast({
        title: "Expense deleted",
        description: "Expense has been deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses", user?.stationId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete expense",
        variant: "destructive",
      });
    },
  });


  const onSubmit = (data: any) => {
    if (editExpenseId) {
      updateExpenseMutation.mutate({ id: editExpenseId, data });
    } else {
      createExpenseMutation.mutate(data);
    }
  };

  const { data: expenses = [], isLoading } = useQuery<Expense[]>({
    queryKey: ["/api/expenses", user?.stationId],
    queryFn: () => apiRequest("GET", `/api/expenses?stationId=${user?.stationId}`).then(res => res.json()),
    enabled: !!user?.stationId,
  });

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ["/api/accounts", user?.stationId],
    queryFn: () => apiRequest("GET", `/api/accounts?stationId=${user?.stationId}&type=expense`).then(res => res.json()),
    enabled: !!user?.stationId,
  });

  const handleApplyFilters = () => {
    let filtered = expenses.filter((expense) => {
      const matchesSearch = expense.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        expense.receiptNumber?.toLowerCase().includes(searchTerm.toLowerCase());

      let matchesDate = true;
      if (fromDate && toDate) {
        const expenseDate = new Date(expense.expenseDate || expense.createdAt);
        matchesDate = expenseDate >= fromDate && expenseDate <= toDate;
      }

      // Filter by account
      const accountFilterApplied = selectedAccountFilter === "all" || (expense.accountId === selectedAccountFilter);

      return matchesSearch && matchesDate && accountFilterApplied;
    });
    setFilteredExpenses(filtered);
  };

  const handlePrintReport = () => {
    const dataToUse = filteredExpenses.length > 0 ? filteredExpenses : expenses;
    const printContent = generateEnhancedPrintTemplate({
      title: "Expense Management Report",
      data: dataToUse,
      columns: [
        { key: 'expenseDate', label: 'Date', format: 'date' },
        { key: 'description', label: 'Description' },
        { key: 'amount', label: 'Amount', format: 'currency' },
        { key: 'account.name', label: 'Account' },
        { key: 'receiptNumber', label: 'Receipt #' }
      ],
      showSummary: true,
      summaryData: {
        'Total Expenses': `${dataToUse.length}`,
        'Total Amount': `${formatCurrency(dataToUse.reduce((sum, exp) => sum + parseFloat(exp.amount || '0'), 0))}`,
        'Date Range': fromDate && toDate ?
          `${format(fromDate, 'MMM dd, yyyy')} - ${format(toDate, 'MMM dd, yyyy')}` :
          'All Time'
      },
      showDate: true,
      showPageNumbers: true
    });

    globalPrintDocument(printContent, `Expense_Report_${format(new Date(), 'yyyy-MM-dd')}`);
  };

  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>("all");

  useEffect(() => {
    handleApplyFilters();
  }, [searchTerm, fromDate, toDate, expenses, selectedAccountFilter]);

  useEffect(() => {
    setFilteredExpenses(expenses);
  }, [expenses]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3 mb-4"></div>
          <div className="h-4 bg-muted rounded w-1/2 mb-8"></div>
          <div className="h-96 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount || '0'), 0);
  const thisMonthExpenses = filteredExpenses.filter(exp => {
    const expenseDate = new Date(exp.expenseDate || exp.createdAt);
    const now = new Date();
    return expenseDate.getMonth() === now.getMonth() && expenseDate.getFullYear() === now.getFullYear();
  }).length;

  const handleEditExpense = (expense: Expense) => {
    setEditExpenseId(expense.id);
    form.reset({
      description: expense.description,
      amount: expense.amount,
      accountId: expense.accountId || "",
      expenseDate: expense.expenseDate ? new Date(expense.expenseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      receiptNumber: expense.receiptNumber || "",
      notes: expense.notes || "",
    });
    setOpen(true);
  };

  const handleDeleteExpense = (expense: Expense) => {
    if (window.confirm(`Are you sure you want to delete expense: "${expense.description}"?`)) {
      deleteExpenseMutation.mutate(expense.id);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setFromDate(undefined);
    setToDate(undefined);
    setSelectedAccountFilter("all");
  };

  return (
    <ResponsiveContainer>
    <div className="space-y-6 fade-in">
      <StandardPageHeader
        title="Expense Management"
        subtitle="Track and manage business expenses and operational costs"
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        showDateFilter={true}
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onFilter={handleApplyFilters}
        onPrint={handlePrintReport}
      >
        <Dialog open={open} onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) {
            setEditExpenseId(null);
            form.reset();
          }
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => {
              // Reset form and edit ID when opening for a new expense
              setEditExpenseId(null);
              form.reset({
                accountId: "",
                amount: "",
                description: "",
                notes: "",
                expenseDate: new Date().toISOString().split('T')[0],
                receiptNumber: "",
              });
            }}>
              <Plus className="w-4 h-4 mr-2" />
              Record Expense
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editExpenseId ? "Edit Expense" : "Record New Expense"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="expenseDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expense Date *</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              handleApplyFilters();
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount ({currencyConfig.symbol}) *</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" placeholder="0.00" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="accountId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Account *</FormLabel>
                      <FormControl>
                        <Combobox
                          options={accounts.map(a => ({ value: a.id, label: `${a.code} - ${a.name}` }))}
                          value={field.value}
                          onValueChange={field.onChange}
                          placeholder="Select account"
                          emptyMessage="No expense accounts found"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description *</FormLabel>
                      <FormControl>
                        <Input placeholder="Expense description" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="receiptNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Receipt Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Receipt/Invoice number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Additional notes" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end space-x-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createExpenseMutation.isPending || updateExpenseMutation.isPending}>
                    {editExpenseId ? "Update Expense" : "Record Expense"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </StandardPageHeader>

      {/* Filters and Summary */}
      <Card>
        <CardContent>
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4 mb-4">
            <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto">
               <div className="w-full lg:min-w-64">
                 <label className="block text-sm font-medium mb-1">Account</label>
                 <Select value={selectedAccountFilter} onValueChange={setSelectedAccountFilter}>
                   <SelectTrigger>
                     <SelectValue placeholder="Filter by account" />
                   </SelectTrigger>
                   <SelectContent>
                     <SelectItem value="all">All Accounts</SelectItem>
                     {accounts.map(account => (
                       <SelectItem key={account.id} value={account.id}>
                         {account.code} - {account.name}
                       </SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
               </div>
              <div className="w-full lg:min-w-64">
                 <StandardDateFilter 
                   onFilter={(dates) => {
                     setFromDate(dates.from);
                     setToDate(dates.to);
                     handleApplyFilters();
                   }}
                   compact={true}
                   showPeriodSelect={true}
                 />
               </div>
            </div>
            <div className="flex gap-2">
               <Button variant="outline" size="sm" onClick={clearFilters}>
                 Clear Filters
               </Button>
               <Button variant="outline" size="sm" onClick={handlePrintReport}>
                 <Download className="w-4 h-4 mr-2" />
                 Export Report
               </Button>
             </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-primary">{filteredExpenses.length}</div>
            <div className="text-sm text-muted-foreground">Total Expenses</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-red-600">{formatCurrency(totalExpenses)}</div>
            <div className="text-sm text-muted-foreground">Total Amount</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-orange-600">{thisMonthExpenses}</div>
            <div className="text-sm text-muted-foreground">This Month</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-blue-600">
              {formatCurrency(totalExpenses / (filteredExpenses.length || 1))}
            </div>
            <div className="text-sm text-muted-foreground">Average Expense</div>
          </CardContent>
        </Card>
      </div>

      {/* Expenses Table */}
      <StandardTableContainer title="Expense Records">
        <table className="w-full">
          <thead className="bg-muted">
            <tr>
              <th className="text-left p-3 font-medium">Date</th>
              <th className="text-left p-3 font-medium">Description</th>
              <th className="text-left p-3 font-medium">Account</th>
              <th className="text-right p-3 font-medium">Amount</th>
              <th className="text-center p-3 font-medium">Receipt #</th>
              <th className="text-center p-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.length > 0 ? filteredExpenses.map((expense) => (
              <tr key={expense.id} className="border-b border-border hover:bg-muted/50">
                <td className="p-3">
                  {expense.expenseDate ? format(new Date(expense.expenseDate), 'MMM dd, yyyy') : 'N/A'}
                </td>
                <td className="p-3">
                  <div className="font-medium">{expense.description}</div>
                  {expense.notes && (
                    <div className="text-sm text-muted-foreground">{expense.notes}</div>
                  )}
                </td>
                <td className="p-3">
                  {accounts.find(a => a.id === expense.accountId)?.name || 'Unknown Account'}
                </td>
                <td className="p-3 text-right font-semibold text-red-600">
                  {formatCurrency(parseFloat(expense.amount || '0'))}
                </td>
                <td className="p-3 text-center">
                  {expense.receiptNumber || '-'}
                </td>
                <td className="p-3 text-center">
                  <div className="flex items-center justify-center space-x-2">
                    <Button variant="outline" size="sm" className="p-2" onClick={() => handleEditExpense(expense)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="sm" className="p-2 text-red-600" onClick={() => handleDeleteExpense(expense)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">
                  No expenses found for the selected criteria
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </StandardTableContainer>
    </div>
    </ResponsiveContainer>
  );
}