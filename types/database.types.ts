// Database Types - Generado desde Supabase Schema
// Representa la estructura de las tablas en Supabase

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          processor_subscription_id: string;
          processor_customer_id: string;
          variant_id: string;
          plan_key: "free" | "starter" | "pro" | "zenmode";
          billing_interval: "monthly" | "annual";
          status: "active" | "cancelled" | "expired" | "paused" | "past_due" | "unpaid" | "on_trial";
          current_period_end: string | null;
          customer_portal_url: string | null;
          wompi_payment_source_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          processor_subscription_id: string;
          processor_customer_id: string;
          variant_id: string;
          plan_key: "free" | "starter" | "pro" | "zenmode";
          billing_interval: "monthly" | "annual";
          status: "active" | "cancelled" | "expired" | "paused" | "past_due" | "unpaid" | "on_trial";
          current_period_end?: string | null;
          customer_portal_url?: string | null;
          wompi_payment_source_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          processor_subscription_id?: string;
          processor_customer_id?: string;
          variant_id?: string;
          plan_key?: "free" | "starter" | "pro" | "zenmode";
          billing_interval?: "monthly" | "annual";
          status?: "active" | "cancelled" | "expired" | "paused" | "past_due" | "unpaid" | "on_trial";
          current_period_end?: string | null;
          customer_portal_url?: string | null;
          wompi_payment_source_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          timezone: string;
          currency: string;
          has_completed_tour: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          timezone?: string;
          currency?: string;
          has_completed_tour?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          timezone?: string;
          currency?: string;
          has_completed_tour?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          account_type: "evaluation" | "live";
          broker: string | null;
          platform: string | null;
          initial_balance: number;
          starting_balance: number;
          current_balance: number;
          manual_adjustments: number | null;
          drawdown_type: "trailing" | "static";
          max_drawdown: number;
          profit_target: number | null;
          buffer_amount: number | null;
          start_date: string;
          status: "active" | "passed" | "failed" | "inactive";
          notes: string | null;
          consistency_percent: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          account_type: "evaluation" | "live";
          broker?: string | null;
          platform?: string | null;
          initial_balance: number;
          starting_balance: number;
          current_balance: number;
          manual_adjustments?: number | null;
          drawdown_type: "trailing" | "static";
          max_drawdown: number;
          profit_target?: number | null;
          buffer_amount?: number | null;
          start_date: string;
          status?: "active" | "passed" | "failed" | "inactive";
          notes?: string | null;
          consistency_percent?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          account_type?: "evaluation" | "live";
          broker?: string | null;
          platform?: string | null;
          initial_balance?: number;
          starting_balance?: number;
          current_balance?: number;
          manual_adjustments?: number | null;
          drawdown_type?: "trailing" | "static";
          max_drawdown?: number;
          profit_target?: number | null;
          buffer_amount?: number | null;
          start_date?: string;
          status?: "active" | "passed" | "failed" | "inactive";
          notes?: string | null;
          consistency_percent?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      daily_summaries: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          summary_date: string;
          total_trades: number;
          winning_trades: number;
          losing_trades: number;
          gross_pnl: number;
          net_pnl: number;
          commissions: number;
          starting_balance: number | null;
          ending_balance: number | null;
          notes: string | null;
          micro_photo_path: string | null;
          macro_photo_path: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id: string;
          summary_date: string;
          total_trades?: number;
          winning_trades?: number;
          losing_trades?: number;
          gross_pnl?: number;
          net_pnl?: number;
          commissions?: number;
          starting_balance?: number | null;
          ending_balance?: number | null;
          notes?: string | null;
          micro_photo_path?: string | null;
          macro_photo_path?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          account_id?: string;
          summary_date?: string;
          total_trades?: number;
          winning_trades?: number;
          losing_trades?: number;
          gross_pnl?: number;
          net_pnl?: number;
          commissions?: number;
          starting_balance?: number | null;
          ending_balance?: number | null;
          notes?: string | null;
          micro_photo_path?: string | null;
          macro_photo_path?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      instrument_specs: {
        Row: {
          id: string;
          symbol: string;
          name: string;
          tick_size: number;
          tick_value: number;
          category: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          symbol: string;
          name: string;
          tick_size: number;
          tick_value: number;
          category: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          symbol?: string;
          name?: string;
          tick_size?: number;
          tick_value?: number;
          category?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      trades: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          instrument_id: string;
          trade_date: string;
          contracts: number;
          side: 'long' | 'short';
          result: number;
          exit_reason: 'take_profit' | 'stop_loss' | 'trailing' | 'break_even' | 'manual' | 'timeout' | null;
          followed_plan: boolean;
          emotions: string[] | null;
          notes: string | null;
          screenshot_url: string | null;
          entry_time: string | null;
          exit_time: string | null;
          screenshot_urls: string[] | null;
          source: string;
          external_ref: string[] | null;
          entry_price: number | null;
          exit_price: number | null;
          commission: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id: string;
          instrument_id: string;
          trade_date: string;
          contracts: number;
          side: 'long' | 'short';
          result: number;
          exit_reason?: 'take_profit' | 'stop_loss' | 'trailing' | 'break_even' | 'manual' | 'timeout' | null;
          followed_plan?: boolean;
          emotions?: string[] | null;
          notes?: string | null;
          screenshot_url?: string | null;
          entry_time?: string | null;
          exit_time?: string | null;
          screenshot_urls?: string[] | null;
          source?: string;
          external_ref?: string[] | null;
          entry_price?: number | null;
          exit_price?: number | null;
          commission?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          account_id?: string;
          instrument_id?: string;
          trade_date?: string;
          contracts?: number;
          side?: 'long' | 'short';
          result?: number;
          exit_reason?: 'take_profit' | 'stop_loss' | 'trailing' | 'break_even' | 'manual' | 'timeout' | null;
          followed_plan?: boolean;
          emotions?: string[] | null;
          notes?: string | null;
          screenshot_url?: string | null;
          entry_time?: string | null;
          exit_time?: string | null;
          screenshot_urls?: string[] | null;
          source?: string;
          external_ref?: string[] | null;
          entry_price?: number | null;
          exit_price?: number | null;
          commission?: number | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      trading_plans: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          daily_profit_target: number | null;
          daily_loss_limit: number | null;
          weekly_profit_target: number | null;
          weekly_loss_limit: number | null;
          monthly_profit_target: number | null;
          monthly_loss_limit: number | null;
          entry_rules: string | null;
          exit_rules: string | null;
          max_risk_per_trade: number | null;
          max_daily_trades: number | null;
          max_concurrent_positions: number | null;
          min_risk_reward_ratio: number | null;
          allowed_instruments: string[] | null;
          trading_start_time: string | null;
          trading_end_time: string | null;
          trading_days: number[] | null;
          pre_trade_checklist: string[] | null;
          strategy_notes: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id: string;
          daily_profit_target?: number | null;
          daily_loss_limit?: number | null;
          weekly_profit_target?: number | null;
          weekly_loss_limit?: number | null;
          monthly_profit_target?: number | null;
          monthly_loss_limit?: number | null;
          entry_rules?: string | null;
          exit_rules?: string | null;
          max_risk_per_trade?: number | null;
          max_daily_trades?: number | null;
          max_concurrent_positions?: number | null;
          min_risk_reward_ratio?: number | null;
          allowed_instruments?: string[] | null;
          trading_start_time?: string | null;
          trading_end_time?: string | null;
          trading_days?: number[] | null;
          pre_trade_checklist?: string[] | null;
          strategy_notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          account_id?: string;
          daily_profit_target?: number | null;
          daily_loss_limit?: number | null;
          weekly_profit_target?: number | null;
          weekly_loss_limit?: number | null;
          monthly_profit_target?: number | null;
          monthly_loss_limit?: number | null;
          entry_rules?: string | null;
          exit_rules?: string | null;
          max_risk_per_trade?: number | null;
          max_daily_trades?: number | null;
          max_concurrent_positions?: number | null;
          min_risk_reward_ratio?: number | null;
          allowed_instruments?: string[] | null;
          trading_start_time?: string | null;
          trading_end_time?: string | null;
          trading_days?: number[] | null;
          pre_trade_checklist?: string[] | null;
          strategy_notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      ai_conversations: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          session_date: string;
          summary: string | null;
          trades_registered: number;
          status: 'active' | 'closed';
          started_at: string;
          closed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id: string;
          session_date?: string;
          summary?: string | null;
          trades_registered?: number;
          status?: 'active' | 'closed';
          started_at?: string;
          closed_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          account_id?: string;
          session_date?: string;
          summary?: string | null;
          trades_registered?: number;
          status?: 'active' | 'closed';
          started_at?: string;
          closed_at?: string | null;
        };
      };
      ai_messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: 'user' | 'assistant';
          content: string;
          image_url: string | null;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: 'user' | 'assistant';
          content: string;
          image_url?: string | null;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          role?: 'user' | 'assistant';
          content?: string;
          image_url?: string | null;
          metadata?: Json | null;
          created_at?: string;
        };
      };
    };
  };
}
