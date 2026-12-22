import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { toast } from "sonner";
import {
  validatePaymentCap,
  type Material,
  type PartyType,
  type PaymentKind,
  type PaymentMode,
} from "@/lib/calculations";
import { getSardarjiPayments, SARDARJI_PAYMENTS_STORAGE_KEY } from "@/lib/sardarji-commission";

type NonNullableFields<T> = {
  [K in keyof T]: NonNullable<T[K]>;
};

export type LoadDetail = Omit<
  Tables<"load_details_view">,
  | "id"
  | "load_date"
  | "material"
  | "supplier_id"
  | "supplier_name"
  | "tons_bought"
  | "buy_rate"
  | "agency_id"
  | "agency_name"
  | "truck_number"
  | "tons_loaded"
  | "freight_rate"
  | "gst_rate"
  | "tcs_rate"
  | "purchase_amount"
  | "purchase_gst"
  | "purchase_tcs"
  | "purchase_total"
  | "purchase_paid"
  | "purchase_pending"
  | "freight_amount"
  | "freight_paid"
  | "freight_pending"
  | "sale_paid"
  | "is_overdue"
  | "created_at"
  | "updated_at"
> & {
  id: string;
  load_date: string;
  material: Material;
  supplier_id: string;
  supplier_name: string;
  tons_bought: number;
  buy_rate: number;
  agency_id: string;
  agency_name: string;
  truck_number: string;
  tons_loaded: number;
  freight_rate: number;
  gst_rate: number;
  tcs_rate: number;
  purchase_amount: number;
  purchase_gst: number;
  purchase_tcs: number;
  purchase_total: number;
  purchase_paid: number;
  purchase_pending: number;
  freight_amount: number;
  freight_paid: number;
  freight_pending: number;
  sale_paid: number;
  is_overdue: boolean;
  created_at: string;
  updated_at: string;
};

export type MonthlyReport = NonNullableFields<Tables<"monthly_reports_view">>;
export type UnsoldStock = NonNullableFields<Tables<"unsold_stock_view">>;
export type PartyBalance = Omit<
  Tables<"party_balances_view">,
  "party_id" | "party_name" | "party_type" | "total_billed" | "total_paid" | "pending_balance"
> & {
  party_id: string;
  party_name: string;
  party_type: PartyType;
  total_billed: number;
  total_paid: number;
  pending_balance: number;
};
export type Party = Omit<Tables<"parties">, "type"> & { type: PartyType };
export type Payment = Omit<Tables<"payments">, "kind" | "mode"> & {
  kind: PaymentKind;
  mode: PaymentMode;
};
export type SardarjiPaymentMode = Tables<"sardarji_payments">["mode"];
export type SardarjiPaymentRecord = Tables<"sardarji_payments">;
export type Settings = Tables<"settings">;
export type AuditLog = Tables<"audit_logs">;

export type RealtimeStatus = "SUBSCRIBED" | "TIMED_OUT" | "CLOSED" | "CHANNEL_ERROR" | "CONNECTING";

export function useLoadAccounts(options?: { enabled?: boolean }) {
  const isEnabled = options?.enabled ?? true;
  const queryClient = useQueryClient();
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("CONNECTING");

  // Helper to ensure Supabase session token is resolved before calling queries
  const ensureSessionReady = async () => {
    try {
      await supabase.auth.getSession();
    } catch {
      // ignore
    }
  };

  // 1. Settings Query (Authoritative parameters from settings table - NO fallback)
  const settingsQuery = useQuery({
    queryKey: ["settings"],
    enabled: isEnabled,
    queryFn: async (): Promise<Settings> => {
      await ensureSessionReady();
      const { data, error } = await supabase.from("settings").select("*").limit(1).maybeSingle();

      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error("Settings configuration row missing in database.");
      }

      return data as Settings;
    },
    staleTime: 60 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 2. Loads Details View Query
  const loadsQuery = useQuery({
    queryKey: ["loads"],
    enabled: isEnabled,
    queryFn: async (): Promise<LoadDetail[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("load_details_view")
        .select("*")
        .order("load_date", { ascending: false });

      if (error) throw error;
      return (data as unknown as LoadDetail[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 3. Parties Query (Active non-deleted parties)
  const partiesQuery = useQuery({
    queryKey: ["parties"],
    enabled: isEnabled,
    queryFn: async (): Promise<Party[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("parties")
        .select("*")
        .is("deleted_at", null)
        .order("name", { ascending: true });

      if (error) throw error;
      return (data as unknown as Party[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 4. Party Balances View Query
  const partyBalancesQuery = useQuery({
    queryKey: ["party_balances"],
    enabled: isEnabled,
    queryFn: async (): Promise<PartyBalance[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("party_balances_view")
        .select("*")
        .order("pending_balance", { ascending: false });

      if (error) throw error;
      return (data as unknown as PartyBalance[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 5. Monthly Reports View Query
  const monthlyReportsQuery = useQuery({
    queryKey: ["monthly_reports"],
    enabled: isEnabled,
    queryFn: async (): Promise<MonthlyReport[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("monthly_reports_view")
        .select("*")
        .order("sale_month", { ascending: false });

      if (error) throw error;
      return (data as unknown as MonthlyReport[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 6. Unsold Stock View Query
  const unsoldStockQuery = useQuery({
    queryKey: ["unsold_stock"],
    enabled: isEnabled,
    queryFn: async (): Promise<UnsoldStock | null> => {
      await ensureSessionReady();
      const { data, error } = await supabase.from("unsold_stock_view").select("*").maybeSingle();

      if (error) throw error;
      return (data as unknown as UnsoldStock) ?? null;
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 7. Audit Logs Query
  const auditLogsQuery = useQuery({
    queryKey: ["audit_logs"],
    enabled: isEnabled,
    queryFn: async (): Promise<AuditLog[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data as unknown as AuditLog[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 7b. Payments Query for Tally-Style Party Ledgers
  const paymentsQuery = useQuery({
    queryKey: ["payments"],
    enabled: isEnabled,
    queryFn: async (): Promise<Payment[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .is("deleted_at", null)
        .order("payment_date", { ascending: true });

      if (error) throw error;
      return (data as unknown as Payment[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // 7c. Shared Sardarji Commission Payments Query (Synced across all firm partners)
  const sardarjiPaymentsQuery = useQuery({
    queryKey: ["sardarji_payments"],
    enabled: isEnabled,
    queryFn: async (): Promise<SardarjiPaymentRecord[]> => {
      await ensureSessionReady();
      const { data, error } = await supabase
        .from("sardarji_payments")
        .select("*")
        .is("deleted_at", null)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data as unknown as SardarjiPaymentRecord[]) ?? [];
    },
    staleTime: 30 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // One-time safe migration of any pre-existing localStorage Sardarji payments to Supabase
  useEffect(() => {
    if (!isEnabled || !sardarjiPaymentsQuery.isSuccess || typeof window === "undefined") return;
    const localList = getSardarjiPayments();
    if (localList.length === 0) return;

    localStorage.removeItem(SARDARJI_PAYMENTS_STORAGE_KEY);
    Promise.all(
      localList.map((item) =>
        supabase.from("sardarji_payments").insert({
          amount: item.amount,
          payment_date: item.payment_date,
          mode: item.mode,
          reference: item.reference ?? null,
        }),
      ),
    )
      .then((results) => {
        const hasError = results.some((r) => r.error);
        if (hasError) {
          localStorage.setItem(SARDARJI_PAYMENTS_STORAGE_KEY, JSON.stringify(localList));
        } else {
          queryClient.invalidateQueries({ queryKey: ["sardarji_payments"] });
        }
      })
      .catch(() => {
        localStorage.setItem(SARDARJI_PAYMENTS_STORAGE_KEY, JSON.stringify(localList));
      });
  }, [isEnabled, sardarjiPaymentsQuery.isSuccess, queryClient]);

  // 8. Realtime Subscriptions for Multi-Partner Instant Sync
  useEffect(() => {
    if (!isEnabled) return;
    const channel = supabase
      .channel("aarav-traders-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "loads" }, () => {
        queryClient.invalidateQueries({ queryKey: ["loads"] });
        queryClient.invalidateQueries({ queryKey: ["monthly_reports"] });
        queryClient.invalidateQueries({ queryKey: ["unsold_stock"] });
        queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => {
        queryClient.invalidateQueries({ queryKey: ["payments"] });
        queryClient.invalidateQueries({ queryKey: ["loads"] });
        queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "parties" }, () => {
        queryClient.invalidateQueries({ queryKey: ["parties"] });
        queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "sardarji_payments" }, () => {
        queryClient.invalidateQueries({ queryKey: ["sardarji_payments"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "settings" }, () => {
        queryClient.invalidateQueries({ queryKey: ["settings"] });
        queryClient.invalidateQueries({ queryKey: ["loads"] });
      })
      .subscribe((status) => {
        setRealtimeStatus(status as RealtimeStatus);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, isEnabled]);

  // Mutations

  // Create Load Mutation
  const createLoadMutation = useMutation({
    mutationFn: async (newLoad: TablesInsert<"loads">) => {
      const { data, error } = await supabase.from("loads").insert(newLoad).select().single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      queryClient.invalidateQueries({ queryKey: ["monthly_reports"] });
      queryClient.invalidateQueries({ queryKey: ["unsold_stock"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Load created successfully!");
    },
    onError: (err: Error) => {
      toast.error(`Failed to create load: ${err.message}`);
    },
  });

  // Update Load Mutation
  const updateLoadMutation = useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<TablesInsert<"loads">>;
    }) => {
      const { data, error } = await supabase
        .from("loads")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      queryClient.invalidateQueries({ queryKey: ["monthly_reports"] });
      queryClient.invalidateQueries({ queryKey: ["unsold_stock"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Load updated successfully!");
    },
    onError: (err: Error) => {
      toast.error(`Failed to update load: ${err.message}`);
    },
  });

  // Soft-Delete Load Mutation (deleted_at = now())
  const softDeleteLoadMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("loads")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      queryClient.invalidateQueries({ queryKey: ["monthly_reports"] });
      queryClient.invalidateQueries({ queryKey: ["unsold_stock"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Load removed successfully.");
    },
    onError: (err: Error) => {
      toast.error(`Failed to delete load: ${err.message}`);
    },
  });

  // Create Party Mutation
  const createPartyMutation = useMutation({
    mutationFn: async (party: TablesInsert<"parties">) => {
      const { data, error } = await supabase.from("parties").insert(party).select().single();

      if (error) throw error;
      return data as Party;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parties"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Party added successfully!");
    },
    onError: (err: Error) => {
      toast.error(`Failed to add party: ${err.message}`);
    },
  });

  // Update Party Mutation
  const updatePartyMutation = useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: {
        name: string;
        type: PartyType;
        phone?: string | null | undefined;
        credit_days?: number | null | undefined;
      };
    }) => {
      const { data, error } = await supabase
        .from("parties")
        .update({
          name: updates.name,
          type: updates.type,
          phone: updates.phone ?? null,
          credit_days: updates.credit_days ?? null,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Party;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parties"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      toast.success("Party updated!");
    },
    onError: (err: Error) => {
      toast.error(`Failed to update party: ${err.message}`);
    },
  });

  // Soft-Delete Party Mutation
  const softDeletePartyMutation = useMutation({
    mutationFn: async (id: string) => {
      const inUse = (loadsQuery.data ?? []).some(
        (l) => l.supplier_id === id || l.agency_id === id || l.buyer_id === id,
      );
      if (inUse) {
        throw new Error("Cannot delete this party because existing trucks use it.");
      }
      const { error } = await supabase
        .from("parties")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parties"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Party removed.");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  // Record Payment Mutation (Enforcing client guard and trigger guard)
  const recordPaymentMutation = useMutation({
    mutationFn: async ({
      payment,
      billTotal,
      existingPayments,
    }: {
      payment: TablesInsert<"payments">;
      billTotal: number;
      existingPayments: number;
    }) => {
      // 1. Client-side cap validation
      const capCheck = validatePaymentCap({
        bill_total: billTotal,
        existing_payments: existingPayments,
        new_payment: payment.amount,
      });

      if (!capCheck.valid) {
        throw new Error(capCheck.error ?? "Payment exceeds remaining balance.");
      }

      // 2. Database Insert (Trigger will enforce on server side as well)
      const { data, error } = await supabase.from("payments").insert(payment).select().single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Payment recorded successfully!");
    },
    onError: (err: Error) => {
      toast.error(`Payment rejected: ${err.message}`);
    },
  });

  // Update Payment Mutation
  const updatePaymentMutation = useMutation({
    mutationFn: async ({
      id,
      updates,
      billTotal,
      existingOtherPayments,
    }: {
      id: string;
      updates: {
        amount: number;
        payment_date: string;
        mode: PaymentMode;
        reference?: string | null | undefined;
      };
      billTotal: number;
      existingOtherPayments: number;
    }) => {
      const capCheck = validatePaymentCap({
        bill_total: billTotal,
        existing_payments: existingOtherPayments,
        new_payment: updates.amount,
      });
      if (!capCheck.valid) {
        throw new Error(capCheck.error ?? "Payment exceeds remaining balance.");
      }

      const { data, error } = await supabase
        .from("payments")
        .update({
          amount: updates.amount,
          payment_date: updates.payment_date,
          mode: updates.mode,
          reference: updates.reference ?? null,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      toast.success("Payment updated!");
    },
    onError: (err: Error) => {
      toast.error(`Failed to update payment: ${err.message}`);
    },
  });

  // Delete / Void Payment Mutation (Soft-delete via deleted_at)
  const deletePaymentMutation = useMutation({
    mutationFn: async (paymentId: string) => {
      const { error } = await supabase
        .from("payments")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", paymentId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      queryClient.invalidateQueries({ queryKey: ["party_balances"] });
      queryClient.invalidateQueries({ queryKey: ["monthly_reports"] });
      toast.success("Payment removed / voided successfully.");
    },
    onError: (err: Error) => {
      toast.error(`Failed to void payment: ${err.message}`);
    },
  });

  // Create Sardarji Commission Payment Mutation
  const createSardarjiPaymentMutation = useMutation({
    mutationFn: async (input: {
      amount: number;
      payment_date: string;
      mode: SardarjiPaymentMode;
      reference?: string | null | undefined;
      note?: string | null | undefined;
    }) => {
      if (input.amount <= 0) throw new Error("Amount must be greater than 0");
      const { data, error } = await supabase
        .from("sardarji_payments")
        .insert({
          amount: Math.round(input.amount * 100) / 100,
          payment_date: input.payment_date,
          mode: input.mode,
          reference: input.reference?.trim() || null,
          note: input.note?.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sardarji_payments"] });
      queryClient.invalidateQueries({ queryKey: ["audit_logs"] });
      toast.success("Payment to Sardarji saved and added to Total Investment.");
    },
    onError: (err: Error) => {
      toast.error(`Failed to save Sardarji payment: ${err.message}`);
    },
  });

  // Update Sardarji Commission Payment Mutation
  const updateSardarjiPaymentMutation = useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: {
        amount: number;
        payment_date: string;
        mode: SardarjiPaymentMode;
        reference?: string | null | undefined;
        note?: string | null | undefined;
      };
    }) => {
      if (updates.amount <= 0) throw new Error("Amount must be greater than 0");
      const { data, error } = await supabase
        .from("sardarji_payments")
        .update({
          amount: Math.round(updates.amount * 100) / 100,
          payment_date: updates.payment_date,
          mode: updates.mode,
          reference: updates.reference?.trim() || null,
          note: updates.note?.trim() || null,
        })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sardarji_payments"] });
      queryClient.invalidateQueries({ queryKey: ["audit_logs"] });
      toast.success("Sardarji payment updated.");
    },
    onError: (err: Error) => {
      toast.error(`Failed to update Sardarji payment: ${err.message}`);
    },
  });

  // Soft-Delete Sardarji Commission Payment Mutation
  const deleteSardarjiPaymentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("sardarji_payments")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sardarji_payments"] });
      queryClient.invalidateQueries({ queryKey: ["audit_logs"] });
      toast.success("Sardarji payment removed.");
    },
    onError: (err: Error) => {
      toast.error(`Failed to remove Sardarji payment: ${err.message}`);
    },
  });

  // Update Settings Mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (updates: Partial<TablesInsert<"settings">>) => {
      const current = settingsQuery.data;
      if (!current?.id || current.id === "default") {
        const { error } = await supabase.from("settings").insert(updates);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("settings")
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq("id", current.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["loads"] });
      toast.success("Settings updated successfully!");
    },
    onError: (err: Error) => {
      toast.error(`Failed to update settings: ${err.message}`);
    },
  });

  return {
    realtimeStatus,
    settings: settingsQuery.data,
    isLoadingSettings: settingsQuery.isLoading,
    errorSettings: settingsQuery.error,
    settingsError: settingsQuery.error,
    refetchSettings: settingsQuery.refetch,
    loads: loadsQuery.data ?? [],
    isLoadingLoads: loadsQuery.isLoading,
    errorLoads: loadsQuery.error,
    refetchLoads: loadsQuery.refetch,
    parties: partiesQuery.data ?? [],
    isLoadingParties: partiesQuery.isLoading,
    errorParties: partiesQuery.error,
    refetchParties: partiesQuery.refetch,
    partyBalances: partyBalancesQuery.data ?? [],
    isLoadingPartyBalances: partyBalancesQuery.isLoading,
    errorPartyBalances: partyBalancesQuery.error,
    payments: paymentsQuery.data ?? [],
    isLoadingPayments: paymentsQuery.isLoading,
    errorPayments: paymentsQuery.error,
    sardarjiPayments: sardarjiPaymentsQuery.data ?? [],
    isLoadingSardarjiPayments: sardarjiPaymentsQuery.isLoading,
    errorSardarjiPayments: sardarjiPaymentsQuery.error,
    monthlyReports: monthlyReportsQuery.data ?? [],
    isLoadingMonthlyReports: monthlyReportsQuery.isLoading,
    errorMonthlyReports: monthlyReportsQuery.error,
    refetchMonthlyReports: monthlyReportsQuery.refetch,
    unsoldStock: unsoldStockQuery.data,
    isLoadingUnsoldStock: unsoldStockQuery.isLoading,
    errorUnsoldStock: unsoldStockQuery.error,
    auditLogs: auditLogsQuery.data ?? [],
    isLoadingAuditLogs: auditLogsQuery.isLoading,
    errorAuditLogs: auditLogsQuery.error,
    // Actions
    createLoad: createLoadMutation.mutateAsync,
    isCreatingLoad: createLoadMutation.isPending,
    updateLoad: updateLoadMutation.mutateAsync,
    isUpdatingLoad: updateLoadMutation.isPending,
    softDeleteLoad: softDeleteLoadMutation.mutateAsync,
    createParty: createPartyMutation.mutateAsync,
    updateParty: updatePartyMutation.mutateAsync,
    softDeleteParty: softDeletePartyMutation.mutateAsync,
    recordPayment: recordPaymentMutation.mutateAsync,
    isRecordingPayment: recordPaymentMutation.isPending,
    updatePayment: updatePaymentMutation.mutateAsync,
    isUpdatingPayment: updatePaymentMutation.isPending,
    deletePayment: deletePaymentMutation.mutateAsync,
    isDeletingPayment: deletePaymentMutation.isPending,
    createSardarjiPayment: createSardarjiPaymentMutation.mutateAsync,
    isCreatingSardarjiPayment: createSardarjiPaymentMutation.isPending,
    updateSardarjiPayment: updateSardarjiPaymentMutation.mutateAsync,
    isUpdatingSardarjiPayment: updateSardarjiPaymentMutation.isPending,
    deleteSardarjiPayment: deleteSardarjiPaymentMutation.mutateAsync,
    isDeletingSardarjiPayment: deleteSardarjiPaymentMutation.isPending,
    updateSettings: updateSettingsMutation.mutateAsync,
  };
}
