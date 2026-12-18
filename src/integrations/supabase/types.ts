export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          country_id: string | null
          created_at: string
          district: string | null
          district_id: string | null
          id: string
          is_default: boolean
          label: string
          lat: number | null
          lng: number | null
          municipality_id: string
          phone: string | null
          province_id: string
          recipient_name: string | null
          reference: string | null
          street: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country_id?: string | null
          created_at?: string
          district?: string | null
          district_id?: string | null
          id?: string
          is_default?: boolean
          label?: string
          lat?: number | null
          lng?: number | null
          municipality_id: string
          phone?: string | null
          province_id: string
          recipient_name?: string | null
          reference?: string | null
          street: string
          updated_at?: string
          user_id: string
        }
        Update: {
          country_id?: string | null
          created_at?: string
          district?: string | null
          district_id?: string | null
          id?: string
          is_default?: boolean
          label?: string
          lat?: number | null
          lng?: number | null
          municipality_id?: string
          phone?: string | null
          province_id?: string
          recipient_name?: string | null
          reference?: string | null
          street?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addresses_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addresses_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addresses_province_id_fkey"
            columns: ["province_id"]
            isOneToOne: false
            referencedRelation: "provinces"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notifications: {
        Row: {
          created_at: string
          emailed_at: string | null
          id: string
          kind: string
          payload: NonNullable<Json>
          read_at: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emailed_at?: string | null
          id?: string
          kind: string
          payload?: NonNullable<Json>
          read_at?: string | null
          subject: string
        }
        Update: {
          created_at?: string
          emailed_at?: string | null
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          subject?: string
        }
        Relationships: []
      }
      affiliate_accounts: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          amount_aoa: number
          base_aoa: number
          created_at: string
          id: string
          note: string | null
          order_id: string | null
          rate_pct: number
          referral_id: string | null
          source: string
          status: Database["public"]["Enums"]["affiliate_commission_status"]
          subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount_aoa?: number
          base_aoa?: number
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string | null
          rate_pct?: number
          referral_id?: string | null
          source: string
          status?: Database["public"]["Enums"]["affiliate_commission_status"]
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          affiliate_id?: string
          amount_aoa?: number
          base_aoa?: number
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string | null
          rate_pct?: number
          referral_id?: string | null
          source?: string
          status?: Database["public"]["Enums"]["affiliate_commission_status"]
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "affiliate_referrals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_referrals: {
        Row: {
          affiliate_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["affiliate_referral_kind"]
          referred_user_id: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["affiliate_referral_kind"]
          referred_user_id: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["affiliate_referral_kind"]
          referred_user_id?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_referrals_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_referrals_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_live_fees: {
        Row: {
          agency_id: string
          amount_aoa: number
          approved_at: string | null
          created_at: string
          id: string
          live_id: string | null
          payment_method: string | null
          proof_url: string | null
          property_id: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["agency_live_fee_status"]
          updated_at: string
          verified_at: string | null
          verified_source: string | null
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          amount_aoa?: number
          approved_at?: string | null
          created_at?: string
          id?: string
          live_id?: string | null
          payment_method?: string | null
          proof_url?: string | null
          property_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["agency_live_fee_status"]
          updated_at?: string
          verified_at?: string | null
          verified_source?: string | null
        }
        Update: {
          agency_id?: string
          amount_aoa?: number
          approved_at?: string | null
          created_at?: string
          id?: string
          live_id?: string | null
          payment_method?: string | null
          proof_url?: string | null
          property_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["agency_live_fee_status"]
          updated_at?: string
          verified_at?: string | null
          verified_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agency_live_fees_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "real_estate_agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_live_fees_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          customer_id: string
          customer_read_at: string
          id: string
          last_message_at: string
          seller_read_at: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          customer_read_at?: string
          id?: string
          last_message_at?: string
          seller_read_at?: string
          store_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          customer_read_at?: string
          id?: string
          last_message_at?: string
          seller_read_at?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          active: boolean
          center_lat: number | null
          center_lng: number | null
          code: string
          created_at: string
          currency_code: string | null
          currency_symbol: string | null
          default_zoom: number
          id: string
          language_code: string
          locale: string
          name: string
          phone_prefix: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          center_lat?: number | null
          center_lng?: number | null
          code: string
          created_at?: string
          currency_code?: string | null
          currency_symbol?: string | null
          default_zoom?: number
          id?: string
          language_code?: string
          locale?: string
          name: string
          phone_prefix?: string | null
        }
        Update: {
          active?: boolean
          center_lat?: number | null
          center_lng?: number | null
          code?: string
          created_at?: string
          currency_code?: string | null
          currency_symbol?: string | null
          default_zoom?: number
          id?: string
          language_code?: string
          locale?: string
          name?: string
          phone_prefix?: string | null
        }
        Relationships: []
      }
      couriers: {
        Row: {
          company_name: string | null
          country_id: string | null
          courier_type: Database["public"]["Enums"]["courier_type"]
          created_at: string
          district: string | null
          district_id: string | null
          document_id: string
          document_photo_url: string | null
          driver_license: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          full_name: string
          id: string
          is_available: boolean
          last_lat: number | null
          last_lng: number | null
          last_location_at: string | null
          lat: number | null
          license_photo_url: string | null
          lng: number | null
          load_capacity: string | null
          municipality_id: string | null
          notes: string | null
          phone: string
          province_id: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["courier_status"]
          street: string | null
          updated_at: string
          user_id: string
          vehicle_brand: string | null
          vehicle_color: string | null
          vehicle_model: string | null
          vehicle_photo_url: string | null
          vehicle_plate: string | null
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          country_id?: string | null
          courier_type: Database["public"]["Enums"]["courier_type"]
          created_at?: string
          district?: string | null
          district_id?: string | null
          document_id: string
          document_photo_url?: string | null
          driver_license?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name: string
          id?: string
          is_available?: boolean
          last_lat?: number | null
          last_lng?: number | null
          last_location_at?: string | null
          lat?: number | null
          license_photo_url?: string | null
          lng?: number | null
          load_capacity?: string | null
          municipality_id?: string | null
          notes?: string | null
          phone: string
          province_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["courier_status"]
          street?: string | null
          updated_at?: string
          user_id: string
          vehicle_brand?: string | null
          vehicle_color?: string | null
          vehicle_model?: string | null
          vehicle_photo_url?: string | null
          vehicle_plate?: string | null
        }
        Update: {
          company_name?: string | null
          country_id?: string | null
          courier_type?: Database["public"]["Enums"]["courier_type"]
          created_at?: string
          district?: string | null
          district_id?: string | null
          document_id?: string
          document_photo_url?: string | null
          driver_license?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string
          id?: string
          is_available?: boolean
          last_lat?: number | null
          last_lng?: number | null
          last_location_at?: string | null
          lat?: number | null
          license_photo_url?: string | null
          lng?: number | null
          load_capacity?: string | null
          municipality_id?: string | null
          notes?: string | null
          phone?: string
          province_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["courier_status"]
          street?: string | null
          updated_at?: string
          user_id?: string
          vehicle_brand?: string | null
          vehicle_color?: string | null
          vehicle_model?: string | null
          vehicle_photo_url?: string | null
          vehicle_plate?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "couriers_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couriers_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_fiscal_profiles: {
        Row: {
          bi_normalized: string | null
          bi_number: string | null
          company_nif: string | null
          country_code: string
          created_at: string
          email: string | null
          fiscal_address: string | null
          identity_conflict: boolean
          identity_locked_at: string | null
          legal_name: string | null
          municipality: string | null
          nif: string | null
          nif_normalized: string | null
          phone: string | null
          province: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bi_normalized?: never
          bi_number?: string | null
          company_nif?: string | null
          country_code?: string
          created_at?: string
          email?: string | null
          fiscal_address?: string | null
          identity_conflict?: boolean
          identity_locked_at?: string | null
          legal_name?: string | null
          municipality?: string | null
          nif?: string | null
          nif_normalized?: never
          phone?: string | null
          province?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bi_normalized?: never
          bi_number?: string | null
          company_nif?: string | null
          country_code?: string
          created_at?: string
          email?: string | null
          fiscal_address?: string | null
          identity_conflict?: boolean
          identity_locked_at?: string | null
          legal_name?: string | null
          municipality?: string | null
          nif?: string | null
          nif_normalized?: never
          phone?: string | null
          province?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      deliveries: {
        Row: {
          assigned_at: string | null
          courier_fee_aoa: number | null
          courier_id: string | null
          created_at: string
          delivered_at: string | null
          delivery_fee_computed_at: string | null
          delivery_fee_currency: string | null
          delivery_fee_distance_m: number | null
          delivery_fee_distance_source: string | null
          delivery_fee_source: string | null
          delivery_tariff_id: string | null
          distance_computed_at: string | null
          distance_destination_lat: number | null
          distance_destination_lng: number | null
          distance_origin_lat: number | null
          distance_origin_lng: number | null
          distance_unit: string | null
          dropoff_address: string | null
          dropoff_lat: number | null
          dropoff_lng: number | null
          id: string
          items_count: number | null
          load_class: string | null
          logistics_incomplete: boolean
          order_id: string
          picked_up_at: string | null
          pickup_address: string | null
          pickup_lat: number | null
          pickup_lng: number | null
          route_computed_at: string | null
          route_distance_m: number | null
          route_duration_s: number | null
          route_polyline: string | null
          route_provider: string | null
          status: string
          straight_distance_m: number | null
          total_volume_cm3: number | null
          total_weight_kg: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          courier_fee_aoa?: number | null
          courier_id?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee_computed_at?: string | null
          delivery_fee_currency?: string | null
          delivery_fee_distance_m?: number | null
          delivery_fee_distance_source?: string | null
          delivery_fee_source?: string | null
          delivery_tariff_id?: string | null
          distance_computed_at?: string | null
          distance_destination_lat?: number | null
          distance_destination_lng?: number | null
          distance_origin_lat?: number | null
          distance_origin_lng?: number | null
          distance_unit?: string | null
          dropoff_address?: string | null
          dropoff_lat?: number | null
          dropoff_lng?: number | null
          id?: string
          items_count?: number | null
          load_class?: string | null
          logistics_incomplete?: boolean
          order_id: string
          picked_up_at?: string | null
          pickup_address?: string | null
          pickup_lat?: number | null
          pickup_lng?: number | null
          route_computed_at?: string | null
          route_distance_m?: number | null
          route_duration_s?: number | null
          route_polyline?: string | null
          route_provider?: string | null
          status?: string
          straight_distance_m?: number | null
          total_volume_cm3?: number | null
          total_weight_kg?: number | null
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          courier_fee_aoa?: number | null
          courier_id?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee_computed_at?: string | null
          delivery_fee_currency?: string | null
          delivery_fee_distance_m?: number | null
          delivery_fee_distance_source?: string | null
          delivery_fee_source?: string | null
          delivery_tariff_id?: string | null
          distance_computed_at?: string | null
          distance_destination_lat?: number | null
          distance_destination_lng?: number | null
          distance_origin_lat?: number | null
          distance_origin_lng?: number | null
          distance_unit?: string | null
          dropoff_address?: string | null
          dropoff_lat?: number | null
          dropoff_lng?: number | null
          id?: string
          items_count?: number | null
          load_class?: string | null
          logistics_incomplete?: boolean
          order_id?: string
          picked_up_at?: string | null
          pickup_address?: string | null
          pickup_lat?: number | null
          pickup_lng?: number | null
          route_computed_at?: string | null
          route_distance_m?: number | null
          route_duration_s?: number | null
          route_polyline?: string | null
          route_provider?: string | null
          status?: string
          straight_distance_m?: number | null
          total_volume_cm3?: number | null
          total_weight_kg?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_delivery_tariff_id_fkey"
            columns: ["delivery_tariff_id"]
            isOneToOne: false
            referencedRelation: "delivery_tariffs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_tariff_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          id: string
          tariff_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          tariff_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          tariff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_tariff_events_tariff_id_fkey"
            columns: ["tariff_id"]
            isOneToOne: false
            referencedRelation: "delivery_tariffs"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_tariff_rules: {
        Row: {
          capacity: string | null
          created_at: string
          id: string
          load_class: string | null
          min_fee_aoa: number | null
          multiplier: number
          tariff_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: string | null
          created_at?: string
          id?: string
          load_class?: string | null
          min_fee_aoa?: number | null
          multiplier?: number
          tariff_id: string
          updated_at?: string
        }
        Update: {
          capacity?: string | null
          created_at?: string
          id?: string
          load_class?: string | null
          min_fee_aoa?: number | null
          multiplier?: number
          tariff_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_tariff_rules_tariff_id_fkey"
            columns: ["tariff_id"]
            isOneToOne: false
            referencedRelation: "delivery_tariffs"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_tariffs: {
        Row: {
          activated_at: string | null
          base_fee_aoa: number
          created_at: string
          created_by: string | null
          currency: string
          deactivated_at: string | null
          id: string
          included_weight_kg: number
          is_active: boolean
          min_fee_aoa: number
          name: string
          notes: string | null
          per_kg_fee_aoa: number
          per_m3_fee_aoa: number
          price_per_km_aoa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          base_fee_aoa?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          deactivated_at?: string | null
          id?: string
          included_weight_kg?: number
          is_active?: boolean
          min_fee_aoa?: number
          name: string
          notes?: string | null
          per_kg_fee_aoa?: number
          per_m3_fee_aoa?: number
          price_per_km_aoa?: number
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          base_fee_aoa?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          deactivated_at?: string | null
          id?: string
          included_weight_kg?: number
          is_active?: boolean
          min_fee_aoa?: number
          name?: string
          notes?: string | null
          per_kg_fee_aoa?: number
          per_m3_fee_aoa?: number
          price_per_km_aoa?: number
          updated_at?: string
        }
        Relationships: []
      }
      delivery_tracking: {
        Row: {
          delivery_id: string
          id: number
          lat: number
          lng: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          delivery_id: string
          id?: number
          lat: number
          lng: number
          updated_at?: string
        }
        Update: {
          delivery_id?: string
          id?: number
          lat?: number
          lng?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_tracking_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      districts: {
        Row: {
          created_at: string
          id: string
          municipality_id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          municipality_id: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          municipality_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "districts_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      exchange_rates: {
        Row: {
          created_at: string
          from_currency: string
          id: string
          rate: number
          source: string
          to_currency: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_currency: string
          id?: string
          rate: number
          source?: string
          to_currency: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          from_currency?: string
          id?: string
          rate?: number
          source?: string
          to_currency?: string
          updated_at?: string
        }
        Relationships: []
      }
      financial_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          new_state: string | null
          operation_id: string | null
          previous_state: string | null
          resource: string
          resource_id: string | null
          result: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          new_state?: string | null
          operation_id?: string | null
          previous_state?: string | null
          resource: string
          resource_id?: string | null
          result: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          new_state?: string | null
          operation_id?: string | null
          previous_state?: string | null
          resource?: string
          resource_id?: string | null
          result?: string
        }
        Relationships: []
      }
      financial_settings: {
        Row: {
          id: boolean
          min_withdrawal_aoa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          min_withdrawal_aoa: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          min_withdrawal_aoa?: number
          updated_at?: string
        }
        Relationships: []
      }
      global_notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          ref_id: string | null
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          ref_id?: string | null
          title: string
          url?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          ref_id?: string | null
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      invoice_items: {
        Row: {
          created_at: string
          description: string
          id: string
          invoice_id: string
          quantity: number
          total_aoa: number
          unit_price_aoa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          quantity?: number
          total_aoa?: number
          unit_price_aoa?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          quantity?: number
          total_aoa?: number
          unit_price_aoa?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_series: {
        Row: {
          code: string
          created_at: string
          doc_kind: string
          id: string
          is_active: boolean
          issuer_kind: string
          next_number: number
          prefix: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          doc_kind: string
          id?: string
          is_active?: boolean
          issuer_kind: string
          next_number?: number
          prefix: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          doc_kind?: string
          id?: string
          is_active?: boolean
          issuer_kind?: string
          next_number?: number
          prefix?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          agt_issued_at: string | null
          agt_number: string | null
          agt_pdf_path: string | null
          agt_registered_at: string | null
          agt_registered_by: string | null
          agt_series: string | null
          agt_total_aoa: number | null
          created_at: string
          currency_code: string
          customer_snapshot: NonNullable<Json>
          doc_kind: string
          fiscal_state: string
          full_number: string
          id: string
          issued_at: string
          issuer_kind: string
          issuer_snapshot: NonNullable<Json>
          legacy_subscription_invoice_id: string | null
          number: number
          order_id: string | null
          payment_method: string | null
          pdf_generated_at: string | null
          pdf_path: string | null
          period_end: string | null
          period_start: string | null
          reference: string | null
          series: string
          status: string
          store_id: string | null
          subscription_id: string | null
          subtotal_aoa: number
          tax_aoa: number
          total_aoa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agt_issued_at?: string | null
          agt_number?: string | null
          agt_pdf_path?: string | null
          agt_registered_at?: string | null
          agt_registered_by?: string | null
          agt_series?: string | null
          agt_total_aoa?: number | null
          created_at?: string
          currency_code?: string
          customer_snapshot?: NonNullable<Json>
          doc_kind: string
          fiscal_state?: string
          full_number: string
          id?: string
          issued_at?: string
          issuer_kind: string
          issuer_snapshot?: NonNullable<Json>
          legacy_subscription_invoice_id?: string | null
          number: number
          order_id?: string | null
          payment_method?: string | null
          pdf_generated_at?: string | null
          pdf_path?: string | null
          period_end?: string | null
          period_start?: string | null
          reference?: string | null
          series: string
          status?: string
          store_id?: string | null
          subscription_id?: string | null
          subtotal_aoa?: number
          tax_aoa?: number
          total_aoa?: number
          updated_at?: string
        }
        Update: {
          agt_issued_at?: string | null
          agt_number?: string | null
          agt_pdf_path?: string | null
          agt_registered_at?: string | null
          agt_registered_by?: string | null
          agt_series?: string | null
          agt_total_aoa?: number | null
          created_at?: string
          currency_code?: string
          customer_snapshot?: NonNullable<Json>
          doc_kind?: string
          fiscal_state?: string
          full_number?: string
          id?: string
          issued_at?: string
          issuer_kind?: string
          issuer_snapshot?: NonNullable<Json>
          legacy_subscription_invoice_id?: string | null
          number?: number
          order_id?: string | null
          payment_method?: string | null
          pdf_generated_at?: string | null
          pdf_path?: string | null
          period_end?: string | null
          period_start?: string | null
          reference?: string | null
          series?: string
          status?: string
          store_id?: string | null
          subscription_id?: string | null
          subtotal_aoa?: number
          tax_aoa?: number
          total_aoa?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_videos: {
        Row: {
          audience: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_published: boolean
          sort_order: number
          source_type: string
          storage_path: string | null
          title: string
          updated_at: string
          youtube_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          sort_order?: number
          source_type: string
          storage_path?: string | null
          title: string
          updated_at?: string
          youtube_id?: string | null
        }
        Update: {
          audience?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          sort_order?: number
          source_type?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          youtube_id?: string | null
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          commission_aoa: number
          created_at: string
          created_by: string | null
          currency: string
          delta_available: number
          delta_pending: number
          delta_reserved: number
          event_ref: string | null
          gross_aoa: number
          id: string
          idempotency_key: string
          kind: string
          net_aoa: number
          order_id: string | null
          origin: string
          status: string
          store_id: string
          withdrawal_id: string | null
        }
        ComputedFields: never
        Insert: {
          commission_aoa?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          delta_available?: number
          delta_pending?: number
          delta_reserved?: number
          event_ref?: string | null
          gross_aoa?: number
          id?: string
          idempotency_key: string
          kind: string
          net_aoa?: number
          order_id?: string | null
          origin: string
          status?: string
          store_id: string
          withdrawal_id?: string | null
        }
        Update: {
          commission_aoa?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          delta_available?: number
          delta_pending?: number
          delta_reserved?: number
          event_ref?: string | null
          gross_aoa?: number
          id?: string
          idempotency_key?: string
          kind?: string
          net_aoa?: number
          order_id?: string | null
          origin?: string
          status?: string
          store_id?: string
          withdrawal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      live_cameras: {
        Row: {
          created_at: string
          id: string
          ingress_id: string | null
          ingress_url: string | null
          label: string
          last_error: string | null
          last_seen_at: string | null
          last_stats: NonNullable<Json>
          live_id: string | null
          participant_identity: string
          source_type: string
          status: string
          store_id: string
          stream_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ingress_id?: string | null
          ingress_url?: string | null
          label: string
          last_error?: string | null
          last_seen_at?: string | null
          last_stats?: NonNullable<Json>
          live_id?: string | null
          participant_identity: string
          source_type: string
          status?: string
          store_id: string
          stream_key?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ingress_id?: string | null
          ingress_url?: string | null
          label?: string
          last_error?: string | null
          last_seen_at?: string | null
          last_stats?: NonNullable<Json>
          live_id?: string | null
          participant_identity?: string
          source_type?: string
          status?: string
          store_id?: string
          stream_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_cameras_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "lives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_cameras_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      live_events: {
        Row: {
          actor_id: string | null
          camera_id: string | null
          created_at: string
          id: string
          kind: string
          level: string
          live_id: string | null
          message: string
          metadata: NonNullable<Json>
          store_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          camera_id?: string | null
          created_at?: string
          id?: string
          kind: string
          level?: string
          live_id?: string | null
          message: string
          metadata?: NonNullable<Json>
          store_id: string
        }
        Update: {
          actor_id?: string | null
          camera_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          level?: string
          live_id?: string | null
          message?: string
          metadata?: NonNullable<Json>
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_events_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "lives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      live_likes: {
        Row: {
          created_at: string
          live_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          live_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          live_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_likes_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "lives"
            referencedColumns: ["id"]
          },
        ]
      }
      live_messages: {
        Row: {
          created_at: string
          id: string
          live_id: string
          sender_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          live_id: string
          sender_id: string
          text: string
        }
        Update: {
          created_at?: string
          id?: string
          live_id?: string
          sender_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_messages_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "lives"
            referencedColumns: ["id"]
          },
        ]
      }
      live_products: {
        Row: {
          live_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          live_id: string
          product_id: string
        }
        Update: {
          live_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_products_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "lives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      live_viewers: {
        Row: {
          joined_at: string
          last_seen_at: string
          live_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          last_seen_at?: string
          live_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          last_seen_at?: string
          live_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_viewers_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "lives"
            referencedColumns: ["id"]
          },
        ]
      }
      lives: {
        Row: {
          active_camera_id: string | null
          active_identity: string | null
          created_at: string
          ended_at: string | null
          id: string
          livekit_room: string
          started_at: string | null
          status: Database["public"]["Enums"]["live_status"]
          store_id: string
          title: string
          viewer_count: number
        }
        ComputedFields: never
        Insert: {
          active_camera_id?: string | null
          active_identity?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          livekit_room: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["live_status"]
          store_id: string
          title: string
          viewer_count?: number
        }
        Update: {
          active_camera_id?: string | null
          active_identity?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          livekit_room?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["live_status"]
          store_id?: string
          title?: string
          viewer_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "lives_active_camera_id_fkey"
            columns: ["active_camera_id"]
            isOneToOne: false
            referencedRelation: "live_cameras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lives_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempts: number
          blocked_until: string | null
          first_attempt_at: string
          key: string
          last_attempt_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          blocked_until?: string | null
          first_attempt_at?: string
          key: string
          last_attempt_at?: string
        }
        Update: {
          attempts?: number
          blocked_until?: string | null
          first_attempt_at?: string
          key?: string
          last_attempt_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
          text: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      municipalities: {
        Row: {
          created_at: string
          id: string
          name: string
          province_id: string
          shipping_fee_aoa: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          province_id: string
          shipping_fee_aoa?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          province_id?: string
          shipping_fee_aoa?: number
        }
        Relationships: [
          {
            foreignKeyName: "municipalities_province_id_fkey"
            columns: ["province_id"]
            isOneToOne: false
            referencedRelation: "provinces"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          quantity: number
          unit_price_aoa: number
          unit_price_brl: number
          unit_volume_cm3: number | null
          unit_weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id: string
          quantity: number
          unit_price_aoa?: number
          unit_price_brl: number
          unit_volume_cm3?: number | null
          unit_weight_kg?: number | null
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
          unit_price_aoa?: number
          unit_price_brl?: number
          unit_volume_cm3?: number | null
          unit_weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_id: string | null
          created_at: string
          customer_id: string
          delivery_distance_m: number | null
          delivery_distance_source: string | null
          delivery_fee_computed_at: string | null
          delivery_fee_currency: string | null
          delivery_fee_source: string | null
          delivery_tariff_id: string | null
          id: string
          items_count: number | null
          logistics_incomplete: boolean
          paid_at: string | null
          payment_method: string | null
          sale_document_issued_at: string | null
          sale_document_number: string | null
          sale_document_url: string | null
          shipping_aoa: number
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          subtotal_aoa: number
          total_aoa: number
          total_brl: number
          total_volume_cm3: number | null
          total_weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          created_at?: string
          customer_id: string
          delivery_distance_m?: number | null
          delivery_distance_source?: string | null
          delivery_fee_computed_at?: string | null
          delivery_fee_currency?: string | null
          delivery_fee_source?: string | null
          delivery_tariff_id?: string | null
          id?: string
          items_count?: number | null
          logistics_incomplete?: boolean
          paid_at?: string | null
          payment_method?: string | null
          sale_document_issued_at?: string | null
          sale_document_number?: string | null
          sale_document_url?: string | null
          shipping_aoa?: number
          status?: Database["public"]["Enums"]["order_status"]
          store_id: string
          subtotal_aoa?: number
          total_aoa?: number
          total_brl: number
          total_volume_cm3?: number | null
          total_weight_kg?: number | null
        }
        Update: {
          address_id?: string | null
          created_at?: string
          customer_id?: string
          delivery_distance_m?: number | null
          delivery_distance_source?: string | null
          delivery_fee_computed_at?: string | null
          delivery_fee_currency?: string | null
          delivery_fee_source?: string | null
          delivery_tariff_id?: string | null
          id?: string
          items_count?: number | null
          logistics_incomplete?: boolean
          paid_at?: string | null
          payment_method?: string | null
          sale_document_issued_at?: string | null
          sale_document_number?: string | null
          sale_document_url?: string | null
          shipping_aoa?: number
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          subtotal_aoa?: number
          total_aoa?: number
          total_brl?: number
          total_volume_cm3?: number | null
          total_weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_delivery_tariff_id_fkey"
            columns: ["delivery_tariff_id"]
            isOneToOne: false
            referencedRelation: "delivery_tariffs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_intents: {
        Row: {
          amount_aoa: number
          commission_pct: number
          created_at: string
          external_id: string | null
          id: string
          order_id: string
          platform_fee_aoa: number
          provider: string
          raw_payload: Json | null
          reference: string | null
          shipping_aoa: number
          status: string
          store_amount_aoa: number
          updated_at: string
          verified_at: string | null
          verified_source: string | null
        }
        ComputedFields: never
        Insert: {
          amount_aoa: number
          commission_pct?: number
          created_at?: string
          external_id?: string | null
          id?: string
          order_id: string
          platform_fee_aoa: number
          provider?: string
          raw_payload?: Json | null
          reference?: string | null
          shipping_aoa?: number
          status?: string
          store_amount_aoa: number
          updated_at?: string
          verified_at?: string | null
          verified_source?: string | null
        }
        Update: {
          amount_aoa?: number
          commission_pct?: number
          created_at?: string
          external_id?: string | null
          id?: string
          order_id?: string
          platform_fee_aoa?: number
          provider?: string
          raw_payload?: Json | null
          reference?: string | null
          shipping_aoa?: number
          status?: string
          store_amount_aoa?: number
          updated_at?: string
          verified_at?: string | null
          verified_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_intents_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          config: NonNullable<Json>
          country_code: string
          created_at: string
          currency_code: string
          currency_symbol: string
          description: string | null
          display_name: string
          gateway_configured: boolean
          icon: string | null
          id: string
          is_active: boolean
          is_cash_on_delivery: boolean
          method_type: string
          requires_proof_upload: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          country_code: string
          created_at?: string
          currency_code: string
          currency_symbol: string
          description?: string | null
          display_name: string
          gateway_configured?: boolean
          icon?: string | null
          id?: string
          is_active?: boolean
          is_cash_on_delivery?: boolean
          method_type: string
          requires_proof_upload?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          country_code?: string
          created_at?: string
          currency_code?: string
          currency_symbol?: string
          description?: string | null
          display_name?: string
          gateway_configured?: boolean
          icon?: string | null
          id?: string
          is_active?: boolean
          is_cash_on_delivery?: boolean
          method_type?: string
          requires_proof_upload?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      payout_requests: {
        Row: {
          amount_aoa: number
          created_at: string
          destination: NonNullable<Json>
          due_at: string
          id: string
          kind: string
          method: string
          note: string | null
          processed_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_aoa: number
          created_at?: string
          destination?: NonNullable<Json>
          due_at?: string
          id?: string
          kind: string
          method?: string
          note?: string | null
          processed_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_aoa?: number
          created_at?: string
          destination?: NonNullable<Json>
          due_at?: string
          id?: string
          kind?: string
          method?: string
          note?: string | null
          processed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payouts: {
        Row: {
          commission_pct: number
          created_at: string
          gross_aoa: number
          gross_brl: number
          id: string
          net_aoa: number
          net_brl: number
          order_id: string
          platform_fee_aoa: number
          release_at: string
          released_at: string | null
          shipping_aoa: number
          status: Database["public"]["Enums"]["payout_status"]
          store_id: string
        }
        ComputedFields: never
        Insert: {
          commission_pct?: number
          created_at?: string
          gross_aoa?: number
          gross_brl: number
          id?: string
          net_aoa?: number
          net_brl: number
          order_id: string
          platform_fee_aoa?: number
          release_at: string
          released_at?: string | null
          shipping_aoa?: number
          status?: Database["public"]["Enums"]["payout_status"]
          store_id: string
        }
        Update: {
          commission_pct?: number
          created_at?: string
          gross_aoa?: number
          gross_brl?: number
          id?: string
          net_aoa?: number
          net_brl?: number
          order_id?: string
          platform_fee_aoa?: number
          release_at?: string
          released_at?: string | null
          shipping_aoa?: number
          status?: Database["public"]["Enums"]["payout_status"]
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_fiscal_identity: {
        Row: {
          country_code: string
          created_at: string
          currency_code: string
          email: string | null
          entity_type: string | null
          fiscal_address: string | null
          id: string
          is_active: boolean
          legal_name: string | null
          municipality: string | null
          nif: string | null
          phone: string | null
          province: string | null
          singleton: boolean
          tax_regime: string | null
          trade_name: string | null
          updated_at: string
          vat_regime: string | null
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          currency_code?: string
          email?: string | null
          entity_type?: string | null
          fiscal_address?: string | null
          id?: string
          is_active?: boolean
          legal_name?: string | null
          municipality?: string | null
          nif?: string | null
          phone?: string | null
          province?: string | null
          singleton?: boolean
          tax_regime?: string | null
          trade_name?: string | null
          updated_at?: string
          vat_regime?: string | null
        }
        Update: {
          country_code?: string
          created_at?: string
          currency_code?: string
          email?: string | null
          entity_type?: string | null
          fiscal_address?: string | null
          id?: string
          is_active?: boolean
          legal_name?: string | null
          municipality?: string | null
          nif?: string | null
          phone?: string | null
          province?: string | null
          singleton?: boolean
          tax_regime?: string | null
          trade_name?: string | null
          updated_at?: string
          vat_regime?: string | null
        }
        Relationships: []
      }
      product_videos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          product_id: string | null
          store_id: string
          thumbnail_url: string | null
          video_url: string
          views: number
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          product_id?: string | null
          store_id: string
          thumbnail_url?: string | null
          video_url: string
          views?: number
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          product_id?: string | null
          store_id?: string
          thumbnail_url?: string | null
          video_url?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_videos_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_videos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          created_at: string
          delivery_class: string | null
          description: string | null
          height_cm: number | null
          id: string
          image_url: string | null
          length_cm: number | null
          name: string
          price_aoa: number
          price_brl: number
          rejection_reason: string | null
          status: Database["public"]["Enums"]["product_status"]
          stock: number
          store_id: string
          updated_at: string
          weight_kg: number | null
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_class?: string | null
          description?: string | null
          height_cm?: number | null
          id?: string
          image_url?: string | null
          length_cm?: number | null
          name: string
          price_aoa?: number
          price_brl: number
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          stock?: number
          store_id: string
          updated_at?: string
          weight_kg?: number | null
          width_cm?: number | null
        }
        Update: {
          created_at?: string
          delivery_class?: string | null
          description?: string | null
          height_cm?: number | null
          id?: string
          image_url?: string | null
          length_cm?: number | null
          name?: string
          price_aoa?: number
          price_brl?: number
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          stock?: number
          store_id?: string
          updated_at?: string
          weight_kg?: number | null
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_public_data: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          id: string
          is_online: boolean
          last_seen_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          display_name?: string | null
          id: string
          is_online?: boolean
          last_seen_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          display_name?: string | null
          id?: string
          is_online?: boolean
          last_seen_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          country_code: string
          country_id: string | null
          created_at: string
          display_name: string | null
          id: string
          is_online: boolean
          language_code: string | null
          last_seen_at: string | null
          partner_type: Database["public"]["Enums"]["partner_type"] | null
          phone: string | null
          theme_preference: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          country_code?: string
          country_id?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          is_online?: boolean
          language_code?: string | null
          last_seen_at?: string | null
          partner_type?: Database["public"]["Enums"]["partner_type"] | null
          phone?: string | null
          theme_preference?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          country_code?: string
          country_id?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_online?: boolean
          language_code?: string | null
          last_seen_at?: string | null
          partner_type?: Database["public"]["Enums"]["partner_type"] | null
          phone?: string | null
          theme_preference?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          agency_id: string
          area_m2: number | null
          bathrooms: number | null
          bedrooms: number | null
          country_id: string | null
          cover_url: string | null
          created_at: string
          description: string | null
          district: string | null
          district_id: string | null
          featured: boolean
          furnished: boolean
          id: string
          lat: number | null
          listing_type: Database["public"]["Enums"]["listing_type"]
          lng: number | null
          municipality_id: string | null
          parking_spots: number | null
          price_aoa: number
          property_type: Database["public"]["Enums"]["property_type"]
          province_id: string | null
          rejection_reason: string | null
          rent_period: string | null
          status: Database["public"]["Enums"]["property_status"]
          street: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          area_m2?: number | null
          bathrooms?: number | null
          bedrooms?: number | null
          country_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          district_id?: string | null
          featured?: boolean
          furnished?: boolean
          id?: string
          lat?: number | null
          listing_type: Database["public"]["Enums"]["listing_type"]
          lng?: number | null
          municipality_id?: string | null
          parking_spots?: number | null
          price_aoa?: number
          property_type: Database["public"]["Enums"]["property_type"]
          province_id?: string | null
          rejection_reason?: string | null
          rent_period?: string | null
          status?: Database["public"]["Enums"]["property_status"]
          street?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          area_m2?: number | null
          bathrooms?: number | null
          bedrooms?: number | null
          country_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          district_id?: string | null
          featured?: boolean
          furnished?: boolean
          id?: string
          lat?: number | null
          listing_type?: Database["public"]["Enums"]["listing_type"]
          lng?: number | null
          municipality_id?: string | null
          parking_spots?: number | null
          price_aoa?: number
          property_type?: Database["public"]["Enums"]["property_type"]
          province_id?: string | null
          rejection_reason?: string | null
          rent_period?: string | null
          status?: Database["public"]["Enums"]["property_status"]
          street?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "properties_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "real_estate_agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_province_id_fkey"
            columns: ["province_id"]
            isOneToOne: false
            referencedRelation: "provinces"
            referencedColumns: ["id"]
          },
        ]
      }
      property_images: {
        Row: {
          created_at: string
          id: string
          image_url: string
          property_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          property_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          property_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "property_images_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_visit_requests: {
        Row: {
          contact_phone: string
          created_at: string
          customer_id: string
          id: string
          message: string | null
          preferred_date: string
          preferred_time: string | null
          property_id: string
          status: Database["public"]["Enums"]["visit_request_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_phone: string
          created_at?: string
          customer_id: string
          id?: string
          message?: string | null
          preferred_date: string
          preferred_time?: string | null
          property_id: string
          status?: Database["public"]["Enums"]["visit_request_status"]
          updated_at?: string
        }
        Update: {
          contact_phone?: string
          created_at?: string
          customer_id?: string
          id?: string
          message?: string | null
          preferred_date?: string
          preferred_time?: string | null
          property_id?: string
          status?: Database["public"]["Enums"]["visit_request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_visit_requests_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      provinces: {
        Row: {
          country_id: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          country_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          country_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "provinces_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      real_estate_agencies: {
        Row: {
          country_id: string | null
          cover_url: string | null
          created_at: string
          description: string | null
          district: string | null
          district_id: string | null
          email: string | null
          id: string
          lat: number | null
          lng: number | null
          logo_url: string | null
          municipality_id: string | null
          name: string
          owner_id: string
          phone: string
          province_id: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["agency_status"]
          street: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          district_id?: string | null
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          logo_url?: string | null
          municipality_id?: string | null
          name: string
          owner_id: string
          phone: string
          province_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["agency_status"]
          street?: string | null
          updated_at?: string
        }
        Update: {
          country_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          district_id?: string | null
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          logo_url?: string | null
          municipality_id?: string | null
          name?: string
          owner_id?: string
          phone?: string
          province_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["agency_status"]
          street?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "real_estate_agencies_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "real_estate_agencies_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "real_estate_agencies_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "real_estate_agencies_province_id_fkey"
            columns: ["province_id"]
            isOneToOne: false
            referencedRelation: "provinces"
            referencedColumns: ["id"]
          },
        ]
      }
      real_estate_agency_private: {
        Row: {
          agency_id: string
          created_at: string
          nif: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          created_at?: string
          nif: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          nif?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "real_estate_agency_private_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: true
            referencedRelation: "real_estate_agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      security_audit_log: {
        Row: {
          actor_id: string | null
          event: string
          id: string
          ip: unknown
          metadata: NonNullable<Json>
          occurred_at: string
          severity: string
          subject_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          event: string
          id?: string
          ip?: unknown
          metadata?: NonNullable<Json>
          occurred_at?: string
          severity?: string
          subject_id?: string | null
          user_agent?: string | null
        }
        Update: {
          actor_id?: string | null
          event?: string
          id?: string
          ip?: unknown
          metadata?: NonNullable<Json>
          occurred_at?: string
          severity?: string
          subject_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      security_config_snapshots: {
        Row: {
          id: string
          label: string
          payload: NonNullable<Json>
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          payload: NonNullable<Json>
          taken_at?: string
        }
        Update: {
          id?: string
          label?: string
          payload?: NonNullable<Json>
          taken_at?: string
        }
        Relationships: []
      }
      service_requirements: {
        Row: {
          created_at: string
          description: string | null
          id: string
          input_type: string
          is_active: boolean
          is_required: boolean
          key: string
          label: string
          service_category: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          input_type?: string
          is_active?: boolean
          is_required?: boolean
          key: string
          label: string
          service_category?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          input_type?: string
          is_active?: boolean
          is_required?: boolean
          key?: string
          label?: string
          service_category?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      service_submissions: {
        Row: {
          created_at: string
          file_url: string | null
          id: string
          requirement_key: string
          store_id: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_url?: string | null
          id?: string
          requirement_key: string
          store_id: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          created_at?: string
          file_url?: string | null
          id?: string
          requirement_key?: string
          store_id?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_submissions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      short_comments: {
        Row: {
          created_at: string
          id: string
          text: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          text: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          text?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "product_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      short_likes: {
        Row: {
          created_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_likes_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "product_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_campaign_config: {
        Row: {
          country_code: string
          created_at: string
          fee_aoa: number
          free_slots: number
          id: number
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          fee_aoa?: number
          free_slots?: number
          id?: number
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          fee_aoa?: number
          free_slots?: number
          id?: number
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      staff_change_requests: {
        Row: {
          id: string
          operation: string
          payload: NonNullable<Json>
          reason: string
          requested_at: string
          requested_by: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          operation: string
          payload: NonNullable<Json>
          reason: string
          requested_at?: string
          requested_by: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          id?: string
          operation?: string
          payload?: NonNullable<Json>
          reason?: string
          requested_at?: string
          requested_by?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      staff_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          bootstrap: boolean
          created_at: string
          delivery: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          nominated_user_id: string | null
          permissions: string[]
          role_id: string
          role_version: number
          status: string
          token_hash: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          bootstrap?: boolean
          created_at?: string
          delivery?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          nominated_user_id?: string | null
          permissions: string[]
          role_id: string
          role_version: number
          status?: string
          token_hash?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          bootstrap?: boolean
          created_at?: string
          delivery?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          nominated_user_id?: string | null
          permissions?: string[]
          role_id?: string
          role_version?: number
          status?: string
          token_hash?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_invitations_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_members: {
        Row: {
          accepted_at: string | null
          invitation_delivery: string
          invite_expires_at: string | null
          invite_token_hash: string | null
          invited_at: string
          invited_by: string
          permissions: string[]
          role_id: string
          status: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          invitation_delivery?: string
          invite_expires_at?: string | null
          invite_token_hash?: string | null
          invited_at?: string
          invited_by: string
          permissions?: string[]
          role_id: string
          status?: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          accepted_at?: string | null
          invitation_delivery?: string
          invite_expires_at?: string | null
          invite_token_hash?: string | null
          invited_at?: string
          invited_by?: string
          permissions?: string[]
          role_id?: string
          status?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_members_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_roles: {
        Row: {
          category: string
          created_at: string
          created_by: string
          id: string
          name: string
          permissions: string[]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by: string
          id?: string
          name: string
          permissions?: string[]
          updated_at?: string
          version?: number
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          permissions?: string[]
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      store_follows: {
        Row: {
          created_at: string
          store_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          store_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          store_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_follows_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_private: {
        Row: {
          bank_account: string | null
          bank_holder: string | null
          bank_name: string | null
          created_at: string
          fiscal_address: string | null
          fiscal_email: string | null
          fiscal_municipality: string | null
          fiscal_phone: string | null
          fiscal_province: string | null
          legal_name: string | null
          nif: string | null
          store_id: string
          tax_regime: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_account?: string | null
          bank_holder?: string | null
          bank_name?: string | null
          created_at?: string
          fiscal_address?: string | null
          fiscal_email?: string | null
          fiscal_municipality?: string | null
          fiscal_phone?: string | null
          fiscal_province?: string | null
          legal_name?: string | null
          nif?: string | null
          store_id: string
          tax_regime?: string | null
          updated_at?: string
        }
        Update: {
          bank_account?: string | null
          bank_holder?: string | null
          bank_name?: string | null
          created_at?: string
          fiscal_address?: string | null
          fiscal_email?: string | null
          fiscal_municipality?: string | null
          fiscal_phone?: string | null
          fiscal_province?: string | null
          legal_name?: string | null
          nif?: string | null
          store_id?: string
          tax_regime?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_private_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_signup_fees: {
        Row: {
          amount_aoa: number
          created_at: string
          id: string
          method: string | null
          proof_url: string | null
          reference: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_aoa?: number
          created_at?: string
          id?: string
          method?: string | null
          proof_url?: string | null
          reference?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          amount_aoa?: number
          created_at?: string
          id?: string
          method?: string | null
          proof_url?: string | null
          reference?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_signup_fees_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_subscriptions: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          expires_at: string | null
          external_id: string | null
          grace_until: string | null
          id: string
          payment_method: string | null
          plan: string
          price_aoa: number
          proof_url: string | null
          provider: string | null
          raw_payload: Json | null
          reference: string | null
          rejection_reason: string | null
          started_at: string | null
          status: string
          store_id: string
          updated_at: string
          verified_at: string | null
          verified_source: string | null
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          expires_at?: string | null
          external_id?: string | null
          grace_until?: string | null
          id?: string
          payment_method?: string | null
          plan?: string
          price_aoa?: number
          proof_url?: string | null
          provider?: string | null
          raw_payload?: Json | null
          reference?: string | null
          rejection_reason?: string | null
          started_at?: string | null
          status?: string
          store_id: string
          updated_at?: string
          verified_at?: string | null
          verified_source?: string | null
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          expires_at?: string | null
          external_id?: string | null
          grace_until?: string | null
          id?: string
          payment_method?: string | null
          plan?: string
          price_aoa?: number
          proof_url?: string | null
          provider?: string | null
          raw_payload?: Json | null
          reference?: string | null
          rejection_reason?: string | null
          started_at?: string | null
          status?: string
          store_id?: string
          updated_at?: string
          verified_at?: string | null
          verified_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_withdrawals: {
        Row: {
          amount_aoa: number
          bank_reference: string | null
          created_at: string
          destination: Json | null
          id: string
          paid_at: string | null
          paid_by: string | null
          processed_at: string | null
          processed_by: string | null
          proof_path: string | null
          rejection_reason: string | null
          requested_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_aoa: number
          bank_reference?: string | null
          created_at?: string
          destination?: Json | null
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          processed_at?: string | null
          processed_by?: string | null
          proof_path?: string | null
          rejection_reason?: string | null
          requested_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          amount_aoa?: number
          bank_reference?: string | null
          created_at?: string
          destination?: Json | null
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          processed_at?: string | null
          processed_by?: string | null
          proof_path?: string | null
          rejection_reason?: string | null
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_withdrawals_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          category: string | null
          country_id: string | null
          cover_url: string | null
          created_at: string
          description: string | null
          district_id: string | null
          id: string
          is_online: boolean
          is_suspended: boolean
          last_seen_at: string | null
          lat: number | null
          lng: number | null
          logo_url: string | null
          municipality_id: string | null
          name: string
          opening_hours: string | null
          owner_id: string
          partner_type: Database["public"]["Enums"]["partner_type"]
          phone: string | null
          province_id: string | null
          rating: number | null
          registration_position: number | null
          rejection_reason: string | null
          review_state: string
          service_category: string | null
          service_tags: string[]
          signup_fee_aoa: number
          signup_fee_required: boolean
          signup_fee_status: string
          signup_fee_waived_at: string | null
          signup_fee_waived_by: string | null
          signup_fee_waived_reason: string | null
          slug: string | null
          status: Database["public"]["Enums"]["store_status"]
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          country_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          district_id?: string | null
          id?: string
          is_online?: boolean
          is_suspended?: boolean
          last_seen_at?: string | null
          lat?: number | null
          lng?: number | null
          logo_url?: string | null
          municipality_id?: string | null
          name: string
          opening_hours?: string | null
          owner_id: string
          partner_type?: Database["public"]["Enums"]["partner_type"]
          phone?: string | null
          province_id?: string | null
          rating?: number | null
          registration_position?: number | null
          rejection_reason?: string | null
          review_state?: string
          service_category?: string | null
          service_tags?: string[]
          signup_fee_aoa?: number
          signup_fee_required?: boolean
          signup_fee_status?: string
          signup_fee_waived_at?: string | null
          signup_fee_waived_by?: string | null
          signup_fee_waived_reason?: string | null
          slug?: string | null
          status?: Database["public"]["Enums"]["store_status"]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          category?: string | null
          country_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          district_id?: string | null
          id?: string
          is_online?: boolean
          is_suspended?: boolean
          last_seen_at?: string | null
          lat?: number | null
          lng?: number | null
          logo_url?: string | null
          municipality_id?: string | null
          name?: string
          opening_hours?: string | null
          owner_id?: string
          partner_type?: Database["public"]["Enums"]["partner_type"]
          phone?: string | null
          province_id?: string | null
          rating?: number | null
          registration_position?: number | null
          rejection_reason?: string | null
          review_state?: string
          service_category?: string | null
          service_tags?: string[]
          signup_fee_aoa?: number
          signup_fee_required?: boolean
          signup_fee_status?: string
          signup_fee_waived_at?: string | null
          signup_fee_waived_by?: string | null
          signup_fee_waived_reason?: string | null
          slug?: string | null
          status?: Database["public"]["Enums"]["store_status"]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stores_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_province_id_fkey"
            columns: ["province_id"]
            isOneToOne: false
            referencedRelation: "provinces"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_history: {
        Row: {
          created_at: string
          from_status: string | null
          id: string
          note: string | null
          store_id: string
          subscription_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          store_id: string
          subscription_id: string
          to_status: string
        }
        Update: {
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          store_id?: string
          subscription_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_history_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_history_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_invoices: {
        Row: {
          amount_aoa: number
          created_at: string
          currency_code: string
          customer_snapshot: NonNullable<Json>
          id: string
          issued_at: string
          number: string
          payment_method: string | null
          period_end: string | null
          period_start: string
          plan_code: string
          plan_name: string
          reference: string | null
          status: string
          store_id: string
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_aoa: number
          created_at?: string
          currency_code?: string
          customer_snapshot?: NonNullable<Json>
          id?: string
          issued_at?: string
          number: string
          payment_method?: string | null
          period_end?: string | null
          period_start?: string
          plan_code: string
          plan_name: string
          reference?: string | null
          status?: string
          store_id: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          amount_aoa?: number
          created_at?: string
          currency_code?: string
          customer_snapshot?: NonNullable<Json>
          id?: string
          issued_at?: string
          number?: string
          payment_method?: string | null
          period_end?: string | null
          period_start?: string
          plan_code?: string
          plan_name?: string
          reference?: string | null
          status?: string
          store_id?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_invoices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_logs: {
        Row: {
          actor_id: string | null
          created_at: string
          event: string
          id: string
          metadata: NonNullable<Json>
          store_id: string | null
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event: string
          id?: string
          metadata?: NonNullable<Json>
          store_id?: string | null
          subscription_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: string
          metadata?: NonNullable<Json>
          store_id?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_logs_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_notifications: {
        Row: {
          created_at: string
          cycle_expires_at: string | null
          id: string
          milestone: string
          store_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_expires_at?: string | null
          id?: string
          milestone: string
          store_id: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          cycle_expires_at?: string | null
          id?: string
          milestone?: string
          store_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_notifications_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount_aoa: number
          created_at: string
          external_id: string | null
          id: string
          method: string | null
          paid_at: string
          raw_payload: Json | null
          reference: string | null
          status: string
          store_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          amount_aoa: number
          created_at?: string
          external_id?: string | null
          id?: string
          method?: string | null
          paid_at?: string
          raw_payload?: Json | null
          reference?: string | null
          status?: string
          store_id: string
          subscription_id: string
        }
        Update: {
          amount_aoa?: number
          created_at?: string
          external_id?: string | null
          id?: string
          method?: string | null
          paid_at?: string
          raw_payload?: Json | null
          reference?: string | null
          status?: string
          store_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          audience: string
          categories: string[]
          code: string
          created_at: string
          currency_code: string
          description: string | null
          features: NonNullable<Json>
          id: string
          is_active: boolean
          max_lives_per_month: number | null
          name: string
          period_days: number
          price_aoa: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          categories?: string[]
          code: string
          created_at?: string
          currency_code?: string
          description?: string | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_lives_per_month?: number | null
          name: string
          period_days?: number
          price_aoa: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          audience?: string
          categories?: string[]
          code?: string
          created_at?: string
          currency_code?: string
          description?: string | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_lives_per_month?: number | null
          name?: string
          period_days?: number
          price_aoa?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      support_ticket_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          from_value: string | null
          id: string
          ticket_id: string
          to_value: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          from_value?: string | null
          id?: string
          ticket_id: string
          to_value?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          from_value?: string | null
          id?: string
          ticket_id?: string
          to_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          from_staff: boolean
          id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          from_staff?: boolean
          id?: string
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          from_staff?: boolean
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          id: string
          reference: string
          status: string
          subject: string
          updated_at: string
          user_id: string
          user_unread: boolean
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string
          id?: string
          reference?: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
          user_unread?: boolean
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          id?: string
          reference?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
          user_unread?: boolean
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          read_at: string | null
          ref_id: string | null
          title: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          ref_id?: string | null
          title: string
          url?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          ref_id?: string | null
          title?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_payment_accounts: {
        Row: {
          account_holder: string | null
          account_number: string | null
          bank_name: string | null
          card_brand: string | null
          card_exp: string | null
          card_last4: string | null
          created_at: string
          extra: NonNullable<Json>
          iban: string | null
          id: string
          is_default: boolean
          label: string | null
          method_type: string
          payment_method_id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_holder?: string | null
          account_number?: string | null
          bank_name?: string | null
          card_brand?: string | null
          card_exp?: string | null
          card_last4?: string | null
          created_at?: string
          extra?: NonNullable<Json>
          iban?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          method_type: string
          payment_method_id: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_holder?: string | null
          account_number?: string | null
          bank_name?: string | null
          card_brand?: string | null
          card_exp?: string | null
          card_last4?: string | null
          created_at?: string
          extra?: NonNullable<Json>
          iban?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          method_type?: string
          payment_method_id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_payment_accounts_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      withdrawal_limits: {
        Row: {
          country_code: string | null
          currency: string
          market_code: string | null
          max_daily_amount: number
          min_amount: number | null
          revision: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          currency: string
          market_code?: string | null
          max_daily_amount: number
          min_amount?: number | null
          revision?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          currency?: string
          market_code?: string | null
          max_daily_amount?: number
          min_amount?: number | null
          revision?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_profiles: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          id: string | null
          is_online: boolean | null
          last_seen_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          display_name?: string | null
          id?: string | null
          is_online?: boolean | null
          last_seen_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          display_name?: string | null
          id?: string | null
          is_online?: boolean | null
          last_seen_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_staff_invite: { Args: { _token: string }; Returns: Json }
      activate_subscription_by_reference: {
        Args: {
          _external_id?: string
          _payload?: Json
          _reference: string
          _verified_source?: string
        }
        Returns: Json
      }
      active_delivery_tariff: {
        Args: Record<PropertyKey, never>
        Returns: {
          activated_at: string | null
          base_fee_aoa: number
          created_at: string
          created_by: string | null
          currency: string
          deactivated_at: string | null
          id: string
          included_weight_kg: number
          is_active: boolean
          min_fee_aoa: number
          name: string
          notes: string | null
          per_kg_fee_aoa: number
          per_m3_fee_aoa: number
          price_per_km_aoa: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "delivery_tariffs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_approve_agency: { Args: { _agency_id: string }; Returns: undefined }
      admin_approve_agency_live_fee: {
        Args: { _fee_id: string }
        Returns: undefined
      }
      admin_approve_property: {
        Args: { _property_id: string }
        Returns: undefined
      }
      admin_approve_store: { Args: { _store_id: string }; Returns: undefined }
      admin_confirm_signup_fee: {
        Args: { _fee_id: string }
        Returns: undefined
      }
      admin_correct_identity: {
        Args: { _bi: string; _nif: string; _reason: string; _user_id: string }
        Returns: Json
      }
      admin_create_store_for_email: {
        Args: {
          _activate?: boolean
          _category?: string
          _email: string
          _name: string
          _phone?: string
        }
        Returns: string
      }
      admin_delivery_tariffs: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_financial_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_financial_transactions: {
        Args: {
          _from?: string
          _limit?: number
          _method?: string
          _status?: string
          _store_id?: string
          _to?: string
        }
        Returns: {
          commission_aoa: number
          created_at: string
          customer_name: string
          gross_aoa: number
          id: string
          items: number
          net_aoa: number
          paid_at: string
          payment_method: string
          reference: string
          status: string
          store_id: string
          store_name: string
          verified: boolean
          verified_source: string
        }[]
      }
      admin_invite_staff: {
        Args: { _email: string; _reason: string; _role_id: string }
        Returns: Json
      }
      admin_list_subscriptions: {
        Args: { _status?: string }
        Returns: {
          cancelled_at: string
          created_at: string
          expires_at: string
          external_id: string
          id: string
          invoice_count: number
          owner_email: string
          payment_method: string
          plan: string
          plan_name: string
          price_aoa: number
          reference: string
          started_at: string
          status: string
          store_id: string
          store_name: string
        }[]
      }
      admin_operational_metrics: { Args: { _filters?: Json }; Returns: Json }
      admin_payout_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_aoa: number
          created_at: string
          due_at: string
          id: string
          kind: string
          method: string
          processed_at: string
          status: string
          user_id: string
          user_name: string
        }[]
      }
      admin_platform_fiscal_documents: {
        Args: { _limit?: number; _state?: string }
        Returns: {
          agt_issued_at: string
          agt_number: string
          agt_pdf_path: string
          agt_registered_at: string
          agt_series: string
          agt_total_aoa: number
          currency_code: string
          doc_kind: string
          fiscal_state: string
          full_number: string
          id: string
          issued_at: string
          number: number
          order_id: string
          series: string
          store_id: string
          store_name: string
          subscription_id: string
          total_aoa: number
        }[]
      }
      admin_register_external_invoice: {
        Args: {
          _invoice_id: string
          _issued_at: string
          _number: string
          _pdf_path?: string
          _series: string
          _total_aoa: number
        }
        Returns: string
      }
      admin_reject_agency: {
        Args: { _agency_id: string; _reason: string }
        Returns: undefined
      }
      admin_reject_agency_live_fee: {
        Args: { _fee_id: string; _reason: string }
        Returns: undefined
      }
      admin_reject_property: {
        Args: { _property_id: string; _reason: string }
        Returns: undefined
      }
      admin_reject_signup_fee: {
        Args: { _fee_id: string; _reason: string }
        Returns: undefined
      }
      admin_reject_store: {
        Args: { _reason: string; _store_id: string }
        Returns: undefined
      }
      admin_reprocess_subscription: {
        Args: { _approve?: boolean; _reference: string }
        Returns: Json
      }
      admin_request_staff_change: {
        Args: { _operation: string; _payload: Json; _reason: string }
        Returns: Json
      }
      admin_review_staff_change: {
        Args: { _approve: boolean; _id: string; _reason: string }
        Returns: Json
      }
      admin_review_withdrawal_limit: {
        Args: { _approve: boolean; _id: string; _reason: string }
        Returns: Json
      }
      admin_revoke_staff_invitation: {
        Args: { _id: string; _reason: string; _version: number }
        Returns: Json
      }
      admin_save_delivery_tariff: {
        Args: { _id: string; _payload: Json; _rules?: Json }
        Returns: string
      }
      admin_save_withdrawal_limit: {
        Args: {
          _country: string
          _currency: string
          _market: string
          _max: number
          _min: number
          _reason: string
          _revision: number
        }
        Returns: Json
      }
      admin_set_delivery_tariff_active: {
        Args: { _active: boolean; _id: string }
        Returns: boolean
      }
      admin_set_staff_status: {
        Args: {
          _reason: string
          _status: string
          _user: string
          _version: number
        }
        Returns: Json
      }
      admin_set_store_review_state: {
        Args: { _reason?: string; _state: string; _store_id: string }
        Returns: undefined
      }
      admin_settle_payout: {
        Args: {
          _bank_reference?: string
          _note?: string
          _payout_id: string
          _status?: string
        }
        Returns: Json
      }
      admin_signup_fees: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_aoa: number
          created_at: string
          first_50: boolean
          id: string
          method: string
          reference: string
          registration_index: number
          reviewed_at: string
          status: string
          store_id: string
          store_name: string
        }[]
      }
      admin_user_phone: { Args: { _user_id: string }; Returns: string }
      admin_waive_signup_fee: {
        Args: { _reason: string; _store_id: string }
        Returns: undefined
      }
      admin_withdrawal_action: {
        Args: {
          _action: string
          _bank_reference?: string
          _id: string
          _proof_path?: string
          _reason?: string
        }
        Returns: Json
      }
      affiliate_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      affiliate_get_or_create_code: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      affiliate_register_referral: { Args: { _code: string }; Returns: Json }
      affiliate_withdrawable: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      agency_live_fee_amount: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      approved_stores_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      assign_delivery_courier: {
        Args: { _courier_id: string; _delivery_id: string }
        Returns: string
      }
      calc_transaction_split: {
        Args: { _amount_aoa: number; _store_id: string }
        Returns: Json
      }
      can_access_realtime_topic: { Args: { _topic: string }; Returns: boolean }
      can_store_go_live: { Args: { _store_id: string }; Returns: boolean }
      cancel_store_subscription: {
        Args: { _reason?: string; _store_id: string }
        Returns: Json
      }
      capacity_supports_class: {
        Args: { _cap: string; _class: string }
        Returns: boolean
      }
      chat_mark_read: { Args: { p_conversation: string }; Returns: undefined }
      check_login_throttle: { Args: { _keys: string[] }; Returns: Json }
      clear_login_attempts: { Args: { _keys: string[] }; Returns: undefined }
      confirm_payment_intent_by_reference: {
        Args: {
          _external_id?: string
          _payload?: Json
          _reference: string
          _verified_source: string
        }
        Returns: Json
      }
      courier_accept_delivery: {
        Args: { _delivery_id: string }
        Returns: string
      }
      courier_capacity_for_type: {
        Args: { _ct: Database["public"]["Enums"]["courier_type"] }
        Returns: string
      }
      courier_delivery_detail: { Args: { _delivery_id: string }; Returns: Json }
      courier_gps_is_fresh: {
        Args: { _at: string; _lat: number; _lng: number }
        Returns: boolean
      }
      courier_location_max_age: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      courier_my_deliveries: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned_at: string
          delivered_at: string
          delivery_id: string
          municipality: string
          order_id: string
          order_status: string
          shipping_aoa: number
          status: string
          store_name: string
          street: string
        }[]
      }
      courier_open_deliveries: {
        Args: Record<PropertyKey, never>
        Returns: {
          courier_fee_aoa: number
          created_at: string
          delivery_id: string
          dropoff_address: string
          gps_fresh: boolean
          items_count: number
          load_class: string
          logistics_incomplete: boolean
          municipality: string
          order_id: string
          pickup_address: string
          pickup_distance_m: number
          shipping_aoa: number
          status: string
          store_name: string
          total_volume_cm3: number
          total_weight_kg: number
        }[]
      }
      courier_set_availability: {
        Args: { _available: boolean }
        Returns: boolean
      }
      courier_type_supports_class: {
        Args: {
          _class: string
          _ct: Database["public"]["Enums"]["courier_type"]
        }
        Returns: boolean
      }
      courier_update_delivery_status: {
        Args: { _delivery_id: string; _status: string }
        Returns: string
      }
      courier_update_location: {
        Args: { _lat: number; _lng: number }
        Returns: string
      }
      courier_withdrawable: { Args: Record<PropertyKey, never>; Returns: Json }
      create_delivery_for_order: {
        Args: { _order_id: string }
        Returns: string
      }
      create_order_with_items: {
        Args: {
          p_address_id: string
          p_items: Json
          p_payment_method?: string
          p_store_id: string
        }
        Returns: string
      }
      create_subscription_intent: {
        Args: {
          _payment_method?: string
          _plan_code: string
          _store_id: string
        }
        Returns: Json
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      delivery_eligible_couriers: {
        Args: { _delivery_id: string }
        Returns: {
          capacity: string
          courier_id: string
          courier_type: string
          display_name: string
          eligible: boolean
          gps_fresh: boolean
          is_available: boolean
          last_location_at: string
          pickup_distance_m: number
          reason: string
        }[]
      }
      delivery_fee_quote: {
        Args: {
          _address_id: string
          _items: Json
          _route_distance_m?: number
          _store_id: string
        }
        Returns: Json
      }
      dispatch_push: {
        Args: { _kind: string; _payload: Json }
        Returns: undefined
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      expire_due_subscriptions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fin_audit: {
        Args: {
          _action: string
          _meta?: Json
          _new: string
          _op: string
          _prev: string
          _resource: string
          _result: string
          _rid: string
        }
        Returns: undefined
      }
      finance_audit_search: { Args: { _filters?: Json }; Returns: Json }
      finance_beneficiaries: { Args: { _filters?: Json }; Returns: Json }
      finance_beneficiary_history: {
        Args: { _id: string; _kind: string; _offset?: number }
        Returns: Json
      }
      finance_beneficiary_sources: {
        Args: Record<PropertyKey, never>
        Returns: {
          bank: string
          beneficiary_id: string
          bi: string
          email: string
          holder: string
          identifier: string
          kind: string
          name: string
          registered_at: string
          user_id: string
          validation: string
        }[]
      }
      finance_mask: { Args: { _value: string }; Returns: string }
      finance_reveal_bank: {
        Args: { _id: string; _kind: string; _reason: string }
        Returns: Json
      }
      finance_withdrawal_consultation: {
        Args: { _kind: string }
        Returns: Json
      }
      fiscal_snapshot_customer: { Args: { _user_id: string }; Returns: Json }
      fiscal_snapshot_platform: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fiscal_snapshot_store: { Args: { _store_id: string }; Returns: Json }
      geo_distance_m: {
        Args: { _lat1: number; _lat2: number; _lng1: number; _lng2: number }
        Returns: number
      }
      get_own_phone: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      identity_availability: {
        Args: { _bi: string; _nif: string }
        Returns: string
      }
      identity_doc_valid: {
        Args: { _bi: string; _nif: string }
        Returns: boolean
      }
      is_delivery_courier: {
        Args: { _delivery_id: string; _user: string }
        Returns: boolean
      }
      is_delivery_participant: {
        Args: { _delivery_id: string; _user: string }
        Returns: boolean
      }
      is_trusted_payment_source: { Args: { _source: string }; Returns: boolean }
      ledger_balances: {
        Args: { _store_id: string }
        Returns: {
          available: number
          pending: number
          reserved: number
        }[]
      }
      live_viewer_count: { Args: { _live_id: string }; Returns: number }
      load_capacity_rank: { Args: { _cap: string }; Returns: number }
      load_class_rank: { Args: { _class: string }; Returns: number }
      log_security_event: {
        Args: {
          _actor?: string
          _event: string
          _metadata?: Json
          _severity?: string
          _subject?: string
        }
        Returns: string
      }
      max_daily_withdrawal_aoa: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      metrics_source_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          category: string
          country_id: string
          district_id: string
          id: string
          label: string
          metric: string
          municipality_id: string
          occurred_at: string
          province_id: string
          source: string
          state: string
          store_id: string
          user_types: string[]
        }[]
      }
      min_withdrawal_aoa: { Args: Record<PropertyKey, never>; Returns: number }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      my_identity_status: { Args: Record<PropertyKey, never>; Returns: Json }
      next_invoice_number: { Args: { _code: string }; Returns: number }
      normalize_identity_doc: { Args: { _v: string }; Returns: string }
      order_load_class: { Args: { _order_id: string }; Returns: string }
      order_logistics_snapshot: {
        Args: { _order_id: string }
        Returns: {
          incomplete: boolean
          items_count: number
          total_volume_cm3: number
          total_weight_kg: number
        }[]
      }
      payout_withdrawn_today: {
        Args: { _kind: string; _user_id: string }
        Returns: number
      }
      rate_limit_hit: {
        Args: {
          _block_minutes: number
          _key: string
          _max_attempts: number
          _window_minutes: number
        }
        Returns: Json
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      register_login_failure: {
        Args: {
          _block_minutes?: number
          _keys: string[]
          _max_attempts?: number
          _window_minutes?: number
        }
        Returns: Json
      }
      register_my_identity: {
        Args: { _bi: string; _full_name: string; _nif: string }
        Returns: Json
      }
      reject_subscription_by_reference: {
        Args: { _payload?: Json; _reference: string; _status: string }
        Returns: Json
      }
      request_payout: {
        Args: { _destination?: Json; _kind: string; _method?: string }
        Returns: Json
      }
      request_store_withdrawal: {
        Args: { _amount: number; _store_id: string }
        Returns: Json
      }
      seller_create_delivery: { Args: { _order_id: string }; Returns: string }
      seller_signup_status: { Args: Record<PropertyKey, never>; Returns: Json }
      set_delivery_route: {
        Args: {
          _delivery_id: string
          _distance_m: number
          _duration_s: number
          _polyline: string
          _provider: string
        }
        Returns: undefined
      }
      set_store_partner_type: {
        Args: {
          _store_id: string
          _type: Database["public"]["Enums"]["partner_type"]
        }
        Returns: undefined
      }
      staff_authorize: { Args: { _permission: string }; Returns: string }
      staff_can: { Args: { _permission: string }; Returns: boolean }
      staff_invitation_delivery: {
        Args: { _delivery: string; _user: string; _version: number }
        Returns: undefined
      }
      staff_invitation_recipient: {
        Args: { _token: string; _user: string }
        Returns: string
      }
      staff_invite_authorize: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      staff_inviter_valid: { Args: { _user: string }; Returns: boolean }
      staff_permissions_valid: {
        Args: { _category: string; _permissions: string[] }
        Returns: boolean
      }
      store_balance: { Args: { _store_id: string }; Returns: Json }
      store_commission_pct: { Args: { _store_id: string }; Returns: number }
      store_follower_count: { Args: { _store_id: string }; Returns: number }
      store_ledger_summary: { Args: { _store_id: string }; Returns: Json }
      store_live_usage: { Args: { _store_id: string }; Returns: Json }
      store_register_sale_document: {
        Args: {
          _issued_at?: string
          _number: string
          _order_id: string
          _url?: string
        }
        Returns: string
      }
      store_subscription_status: { Args: { _store_id: string }; Returns: Json }
      store_withdrawn_today: { Args: { _store_id: string }; Returns: number }
      subscription_renewal_notices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      support_agent_assignments: {
        Args: { p_tickets: string[] }
        Returns: {
          assigned_to: string
          ticket_id: string
        }[]
      }
      support_agent_reply: {
        Args: { p_body: string; p_status?: string; p_ticket: string }
        Returns: undefined
      }
      support_agent_update: {
        Args: {
          p_assign_me?: boolean
          p_category?: string
          p_status?: string
          p_ticket: string
        }
        Returns: undefined
      }
      support_create_ticket: {
        Args: { p_body: string; p_category: string; p_subject: string }
        Returns: Json
      }
      support_is_agent: { Args: Record<PropertyKey, never>; Returns: boolean }
      support_my_thread: {
        Args: { p_ticket: string }
        Returns: {
          body: string
          created_at: string
          from_live_teka: boolean
          id: string
        }[]
      }
      support_notify_agents: {
        Args: {
          p_body: string
          p_kind: string
          p_ticket: string
          p_title: string
        }
        Returns: undefined
      }
      support_user_reply: {
        Args: { p_body: string; p_ticket: string }
        Returns: undefined
      }
      withdrawal_bank_identifier_valid: {
        Args: { _identifier: string }
        Returns: boolean
      }
      withdrawal_day_start: { Args: { _currency?: string }; Returns: string }
      withdrawal_limit_aoa_required: {
        Args: Record<PropertyKey, never>
        Returns: {
          country_code: string | null
          currency: string
          market_code: string | null
          max_daily_amount: number
          min_amount: number | null
          revision: number
          timezone: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "withdrawal_limits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      affiliate_commission_status: "pending" | "released" | "paid" | "cancelled"
      affiliate_referral_kind: "user" | "store"
      agency_live_fee_status: "pending" | "paid" | "approved" | "rejected"
      agency_status: "pending" | "active" | "rejected" | "suspended"
      app_role: "customer" | "seller" | "admin"
      courier_status: "pending" | "active" | "rejected" | "suspended"
      courier_type: "motoboy" | "carro" | "van" | "empresa"
      listing_type: "venda" | "arrendamento"
      live_status: "scheduled" | "live" | "ended"
      order_status:
        | "pending"
        | "paid"
        | "preparing"
        | "shipped"
        | "delivered"
        | "cancelled"
      partner_type: "retail" | "service"
      payout_status: "pending" | "released" | "failed"
      product_status: "pending" | "approved" | "rejected"
      property_status: "pending" | "approved" | "rejected" | "sold" | "rented"
      property_type:
        | "casa"
        | "apartamento"
        | "terreno"
        | "comercial"
        | "escritorio"
      store_status: "pending" | "active" | "rejected"
      visit_request_status: "pending" | "confirmed" | "rejected" | "done"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      affiliate_commission_status: ["pending", "released", "paid", "cancelled"],
      affiliate_referral_kind: ["user", "store"],
      agency_live_fee_status: ["pending", "paid", "approved", "rejected"],
      agency_status: ["pending", "active", "rejected", "suspended"],
      app_role: ["customer", "seller", "admin"],
      courier_status: ["pending", "active", "rejected", "suspended"],
      courier_type: ["motoboy", "carro", "van", "empresa"],
      listing_type: ["venda", "arrendamento"],
      live_status: ["scheduled", "live", "ended"],
      order_status: [
        "pending",
        "paid",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      partner_type: ["retail", "service"],
      payout_status: ["pending", "released", "failed"],
      product_status: ["pending", "approved", "rejected"],
      property_status: ["pending", "approved", "rejected", "sold", "rented"],
      property_type: [
        "casa",
        "apartamento",
        "terreno",
        "comercial",
        "escritorio",
      ],
      store_status: ["pending", "active", "rejected"],
      visit_request_status: ["pending", "confirmed", "rejected", "done"],
    },
  },
} as const
