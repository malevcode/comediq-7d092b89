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
      ad_clicks: {
        Row: {
          ad_id: string
          clicked_at: string | null
          id: string
          placement: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          clicked_at?: string | null
          id?: string
          placement?: string | null
          user_id?: string | null
        }
        Update: {
          ad_id?: string
          clicked_at?: string | null
          id?: string
          placement?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_clicks_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "banner_ads"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_contact_notes: {
        Row: {
          contact_id: string
          created_at: string | null
          created_by: string | null
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          note: string
        }
        Update: {
          contact_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_contact_notes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "ad_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_contacts: {
        Row: {
          borough: string | null
          business_name: string
          business_type: string | null
          contact_name: string | null
          created_at: string | null
          email: string | null
          id: string
          instagram: string | null
          notes: string | null
          phone: string | null
          status: string | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          borough?: string | null
          business_name: string
          business_type?: string | null
          contact_name?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          instagram?: string | null
          notes?: string | null
          phone?: string | null
          status?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          borough?: string | null
          business_name?: string
          business_type?: string | null
          contact_name?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          instagram?: string | null
          notes?: string | null
          phone?: string | null
          status?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      ad_outreach: {
        Row: {
          contact_id: string
          created_at: string | null
          created_by: string | null
          follow_up_date: string | null
          id: string
          method: string | null
          notes: string | null
          outcome: string | null
          outreach_date: string | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string | null
          created_by?: string | null
          follow_up_date?: string | null
          id?: string
          method?: string | null
          notes?: string | null
          outcome?: string | null
          outreach_date?: string | null
          subject?: string | null
        }
        Update: {
          contact_id?: string
          created_at?: string | null
          created_by?: string | null
          follow_up_date?: string | null
          id?: string
          method?: string | null
          notes?: string | null
          outcome?: string | null
          outreach_date?: string | null
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_outreach_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "ad_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_todos: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          priority: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_name: string
          event_type: string
          id: string
          metadata: Json | null
          page_path: string | null
          session_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          event_type: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          session_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          session_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      App_waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          instagram: string | null
          interested_affiliate: boolean
          interested_beta_tester: boolean
          interested_showcase_booking: boolean
          just_curious: boolean
          years_doing_comedy: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          instagram?: string | null
          interested_affiliate?: boolean
          interested_beta_tester?: boolean
          interested_showcase_booking?: boolean
          just_curious?: boolean
          years_doing_comedy?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          instagram?: string | null
          interested_affiliate?: boolean
          interested_beta_tester?: boolean
          interested_showcase_booking?: boolean
          just_curious?: boolean
          years_doing_comedy?: string | null
        }
        Relationships: []
      }
      audience_shows: {
        Row: {
          age_restriction: string | null
          allows_rsvp: boolean | null
          borough: string | null
          confirm_active_agreed: boolean
          created_at: string
          description: string | null
          doors_time: string | null
          expected_audience: number | null
          external_ticket_url: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          host_name: string | null
          id: string
          image_url: string | null
          instagram_handle: string | null
          is_active: boolean | null
          is_featured: boolean | null
          is_independently_produced: boolean | null
          is_paid: boolean | null
          is_recurring: boolean | null
          last_confirmed_active_at: string | null
          latitude: number | null
          laughpass_free_ticket: boolean
          laughpass_ticket_limit: number | null
          lineup: string | null
          longitude: number | null
          parent_show_id: string | null
          price_cents: number | null
          producer_ig_handle: string | null
          recurrence_day: string | null
          recurrence_pattern: string | null
          rsvp_count: number | null
          show_date: string
          show_number_base: number | null
          show_number_base_date: string | null
          show_time: string | null
          show_type: string | null
          showtn_discount_code: string | null
          showtn_discount_type: string | null
          showtn_discount_value: number | null
          showtn_eligible: boolean | null
          showtn_offer_description: string | null
          source: string | null
          source_event_id: string | null
          source_platform: string | null
          source_url: string | null
          status: string | null
          submitted_by: string | null
          ticket_price: string | null
          ticket_url: string | null
          title: string
          updated_at: string
          venue_address: string | null
          venue_name: string
          verified: boolean | null
          welcomes_comedians: boolean
        }
        ComputedFields: never
        Insert: {
          age_restriction?: string | null
          allows_rsvp?: boolean | null
          borough?: string | null
          confirm_active_agreed?: boolean
          created_at?: string
          description?: string | null
          doors_time?: string | null
          expected_audience?: number | null
          external_ticket_url?: string | null
          geocoded_at?: string | null
          geocoding_match_address?: string | null
          geocoding_provider?: string | null
          geocoding_score?: number | null
          host_name?: string | null
          id?: string
          image_url?: string | null
          instagram_handle?: string | null
          is_active?: boolean | null
          is_featured?: boolean | null
          is_independently_produced?: boolean | null
          is_paid?: boolean | null
          is_recurring?: boolean | null
          last_confirmed_active_at?: string | null
          latitude?: number | null
          laughpass_free_ticket?: boolean
          laughpass_ticket_limit?: number | null
          lineup?: string | null
          longitude?: number | null
          parent_show_id?: string | null
          price_cents?: number | null
          producer_ig_handle?: string | null
          recurrence_day?: string | null
          recurrence_pattern?: string | null
          rsvp_count?: number | null
          show_date: string
          show_number_base?: number | null
          show_number_base_date?: string | null
          show_time?: string | null
          show_type?: string | null
          showtn_discount_code?: string | null
          showtn_discount_type?: string | null
          showtn_discount_value?: number | null
          showtn_eligible?: boolean | null
          showtn_offer_description?: string | null
          source?: string | null
          source_event_id?: string | null
          source_platform?: string | null
          source_url?: string | null
          status?: string | null
          submitted_by?: string | null
          ticket_price?: string | null
          ticket_url?: string | null
          title: string
          updated_at?: string
          venue_address?: string | null
          venue_name: string
          verified?: boolean | null
          welcomes_comedians?: boolean
        }
        Update: {
          age_restriction?: string | null
          allows_rsvp?: boolean | null
          borough?: string | null
          confirm_active_agreed?: boolean
          created_at?: string
          description?: string | null
          doors_time?: string | null
          expected_audience?: number | null
          external_ticket_url?: string | null
          geocoded_at?: string | null
          geocoding_match_address?: string | null
          geocoding_provider?: string | null
          geocoding_score?: number | null
          host_name?: string | null
          id?: string
          image_url?: string | null
          instagram_handle?: string | null
          is_active?: boolean | null
          is_featured?: boolean | null
          is_independently_produced?: boolean | null
          is_paid?: boolean | null
          is_recurring?: boolean | null
          last_confirmed_active_at?: string | null
          latitude?: number | null
          laughpass_free_ticket?: boolean
          laughpass_ticket_limit?: number | null
          lineup?: string | null
          longitude?: number | null
          parent_show_id?: string | null
          price_cents?: number | null
          producer_ig_handle?: string | null
          recurrence_day?: string | null
          recurrence_pattern?: string | null
          rsvp_count?: number | null
          show_date?: string
          show_number_base?: number | null
          show_number_base_date?: string | null
          show_time?: string | null
          show_type?: string | null
          showtn_discount_code?: string | null
          showtn_discount_type?: string | null
          showtn_discount_value?: number | null
          showtn_eligible?: boolean | null
          showtn_offer_description?: string | null
          source?: string | null
          source_event_id?: string | null
          source_platform?: string | null
          source_url?: string | null
          status?: string | null
          submitted_by?: string | null
          ticket_price?: string | null
          ticket_url?: string | null
          title?: string
          updated_at?: string
          venue_address?: string | null
          venue_name?: string
          verified?: boolean | null
          welcomes_comedians?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "audience_shows_parent_show_id_fkey"
            columns: ["parent_show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audience_shows_parent_show_id_fkey"
            columns: ["parent_show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      banner_ads: {
        Row: {
          amount_paid: number | null
          client_name: string | null
          contact_id: string | null
          created_at: string | null
          cta_text: string | null
          description: string | null
          end_date: string | null
          external: boolean | null
          href: string
          icon_url: string | null
          id: string
          is_active: boolean | null
          label: string
          payment_method: string | null
          position: string | null
          sort_order: number | null
          start_date: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number | null
          client_name?: string | null
          contact_id?: string | null
          created_at?: string | null
          cta_text?: string | null
          description?: string | null
          end_date?: string | null
          external?: boolean | null
          href: string
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          label: string
          payment_method?: string | null
          position?: string | null
          sort_order?: number | null
          start_date?: string | null
          updated_at?: string | null
        }
        Update: {
          amount_paid?: number | null
          client_name?: string | null
          contact_id?: string | null
          created_at?: string | null
          cta_text?: string | null
          description?: string | null
          end_date?: string | null
          external?: boolean | null
          href?: string
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          label?: string
          payment_method?: string | null
          position?: string | null
          sort_order?: number | null
          start_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banner_ads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "ad_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      book_me_mic_signups: {
        Row: {
          created_at: string
          id: string
          instagram_handle: string
          name: string
          phone_number: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instagram_handle: string
          name: string
          phone_number: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          instagram_handle?: string
          name?: string
          phone_number?: string
          user_id?: string
        }
        Relationships: []
      }
      comedian_likes: {
        Row: {
          comedian_name: string
          comedian_user_id: string | null
          created_at: string
          id: string
          notes: string | null
          rating: number | null
          source_date: string | null
          source_id: string
          source_title: string | null
          source_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comedian_name: string
          comedian_user_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          rating?: number | null
          source_date?: string | null
          source_id: string
          source_title?: string | null
          source_type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          comedian_name?: string
          comedian_user_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          rating?: number | null
          source_date?: string | null
          source_id?: string
          source_title?: string | null
          source_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      comedian_social_links: {
        Row: {
          created_at: string | null
          handle: string
          id: string
          is_primary: boolean | null
          platform: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          handle: string
          id?: string
          is_primary?: boolean | null
          platform: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          handle?: string
          id?: string
          is_primary?: boolean | null
          platform?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comedian_social_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comedian_social_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      comediq_mic_picks: {
        Row: {
          caption: string | null
          created_at: string
          feature_date: string
          headline: string | null
          id: string
          mic_snapshot: NonNullable<Json>
          mic_unique_identifier: string
          notes: string | null
          pick_type: string
          rank: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          feature_date: string
          headline?: string | null
          id?: string
          mic_snapshot: NonNullable<Json>
          mic_unique_identifier: string
          notes?: string | null
          pick_type: string
          rank?: number
          status?: string
          updated_at?: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          feature_date?: string
          headline?: string | null
          id?: string
          mic_snapshot?: NonNullable<Json>
          mic_unique_identifier?: string
          notes?: string | null
          pick_type?: string
          rank?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_visitors: {
        Row: {
          created_at: string
          day: string
          first_path: string | null
          referrer: string | null
          source: string
          user_id: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          first_path?: string | null
          referrer?: string | null
          source?: string
          user_id?: string | null
          visitor_id: string
        }
        Update: {
          created_at?: string
          day?: string
          first_path?: string | null
          referrer?: string | null
          source?: string
          user_id?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      gcal_clicks: {
        Row: {
          created_at: string
          id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gcal_clicks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "gcal_clicks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      growth_opportunities: {
        Row: {
          borough: string | null
          compensation: string | null
          contact_id: string | null
          contact_info: string | null
          created_at: string
          date: string | null
          description: string | null
          external_url: string | null
          id: string
          image_url: string | null
          is_active: boolean
          is_featured: boolean
          status: string
          submitted_by: string | null
          time: string | null
          title: string
          type: string
          updated_at: string
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          borough?: string | null
          compensation?: string | null
          contact_id?: string | null
          contact_info?: string | null
          created_at?: string
          date?: string | null
          description?: string | null
          external_url?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          status?: string
          submitted_by?: string | null
          time?: string | null
          title: string
          type: string
          updated_at?: string
          venue_name?: string | null
        }
        Update: {
          borough?: string | null
          compensation?: string | null
          contact_id?: string | null
          contact_info?: string | null
          created_at?: string
          date?: string | null
          description?: string | null
          external_url?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          status?: string
          submitted_by?: string | null
          time?: string | null
          title?: string
          type?: string
          updated_at?: string
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "growth_opportunities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "ad_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      host_checks: {
        Row: {
          change_done_at: string | null
          change_open_at: string | null
          claimed_at: string
          created_at: string
          followup_at: string | null
          gone_at: string | null
          host_id: string
          id: string
          link_at: string | null
          note: string | null
          opened_at: string | null
          released_at: string | null
          replied_at: string | null
          reply: string | null
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          change_done_at?: string | null
          change_open_at?: string | null
          claimed_at?: string
          created_at?: string
          followup_at?: string | null
          gone_at?: string | null
          host_id: string
          id?: string
          link_at?: string | null
          note?: string | null
          opened_at?: string | null
          released_at?: string | null
          replied_at?: string | null
          reply?: string | null
          sent_at?: string | null
          user_id: string
        }
        Update: {
          change_done_at?: string | null
          change_open_at?: string | null
          claimed_at?: string
          created_at?: string
          followup_at?: string | null
          gone_at?: string | null
          host_id?: string
          id?: string
          link_at?: string | null
          note?: string | null
          opened_at?: string | null
          released_at?: string | null
          replied_at?: string | null
          reply?: string | null
          sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "host_checks_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "mic_host_people"
            referencedColumns: ["id"]
          },
        ]
      }
      host_mic_answers: {
        Row: {
          answer: string
          answered_at: string
          first_at: string
          host_id: string
          mic_id: string
          reason: string | null
          why: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          answered_at?: string
          first_at?: string
          host_id: string
          mic_id: string
          reason?: string | null
          why?: string | null
        }
        Update: {
          answer?: string
          answered_at?: string
          first_at?: string
          host_id?: string
          mic_id?: string
          reason?: string | null
          why?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "host_mic_answers_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "mic_host_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "host_mic_answers_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "host_mic_answers_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "host_mic_answers_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      host_outreach: {
        Row: {
          contacted_at: string | null
          mic_id: string
          note: string | null
          onboarded_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contacted_at?: string | null
          mic_id: string
          note?: string | null
          onboarded_at?: string | null
          updated_at?: string
        }
        Update: {
          contacted_at?: string | null
          mic_id?: string
          note?: string | null
          onboarded_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          applicant_id: string
          applied_at: string | null
          id: string
          message: string | null
          producer_notes: string | null
          responded_at: string | null
          role_id: string
          status: Database["public"]["Enums"]["application_status"] | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          applied_at?: string | null
          id?: string
          message?: string | null
          producer_notes?: string | null
          responded_at?: string | null
          role_id: string
          status?: Database["public"]["Enums"]["application_status"] | null
        }
        Update: {
          applicant_id?: string
          applied_at?: string | null
          id?: string
          message?: string | null
          producer_notes?: string | null
          responded_at?: string | null
          role_id?: string
          status?: Database["public"]["Enums"]["application_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "job_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "job_applications_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "role_openings"
            referencedColumns: ["id"]
          },
        ]
      }
      job_messages: {
        Row: {
          application_id: string
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          sender_id: string
        }
        Update: {
          application_id?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_messages_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      mic_bookings: {
        Row: {
          created_at: string
          event_id: string
          id: string
          marked_by: string | null
          signup_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          marked_by?: string | null
          signup_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          marked_by?: string | null
          signup_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "mic_signup_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mic_bookings_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "mic_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      mic_claims: {
        Row: {
          created_at: string
          id: string
          mic_id: string
          note: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_id: string
          note?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          mic_id?: string
          note?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_claims_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_claims_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_claims_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_comments: {
        Row: {
          comment_text: string
          created_at: string
          id: string
          mic_unique_identifier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_text: string
          created_at?: string
          id?: string
          mic_unique_identifier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          comment_text?: string
          created_at?: string
          id?: string
          mic_unique_identifier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mic_confirm_taps: {
        Row: {
          counted: boolean
          created_at: string
          id: string
          mic_id: string
          month: string
          user_id: string | null
          visitor: string | null
        }
        ComputedFields: never
        Insert: {
          counted: boolean
          created_at?: string
          id?: string
          mic_id: string
          month: string
          user_id?: string | null
          visitor?: string | null
        }
        Update: {
          counted?: boolean
          created_at?: string
          id?: string
          mic_id?: string
          month?: string
          user_id?: string | null
          visitor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mic_confirm_taps_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_confirm_taps_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_confirm_taps_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_confirmation_log: {
        Row: {
          created_at: string
          id: string
          kind: string
          mic_id: string
          outcome: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          mic_id: string
          outcome: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          mic_id?: string
          outcome?: string
          user_id?: string | null
        }
        Relationships: []
      }
      mic_confirmation_texts: {
        Row: {
          body: string | null
          host_id: string | null
          id: string
          kind: string
          mic_id: string | null
          occurrence_date: string | null
          phone: string | null
          provider_id: string | null
          replied_at: string | null
          reply: string | null
          sent_at: string
          status: string
          week_of: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          host_id?: string | null
          id?: string
          kind: string
          mic_id?: string | null
          occurrence_date?: string | null
          phone?: string | null
          provider_id?: string | null
          replied_at?: string | null
          reply?: string | null
          sent_at?: string
          status?: string
          week_of?: string | null
        }
        Update: {
          body?: string | null
          host_id?: string | null
          id?: string
          kind?: string
          mic_id?: string | null
          occurrence_date?: string | null
          phone?: string | null
          provider_id?: string | null
          replied_at?: string | null
          reply?: string | null
          sent_at?: string
          status?: string
          week_of?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mic_confirmation_texts_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "mic_host_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mic_confirmation_texts_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_confirmation_texts_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_confirmation_texts_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_confirmations: {
        Row: {
          created_at: string | null
          id: string
          mic_unique_identifier: string
          month: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          mic_unique_identifier: string
          month: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          mic_unique_identifier?: string
          month?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_confirmations_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_confirmations_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_confirmations_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_edit_history: {
        Row: {
          created_at: string
          editor_id: string | null
          field_name: string
          id: string
          mic_unique_identifier: string
          new_value: string | null
          old_value: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          editor_id?: string | null
          field_name: string
          id?: string
          mic_unique_identifier: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          created_at?: string
          editor_id?: string | null
          field_name?: string
          id?: string
          mic_unique_identifier?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      mic_flags: {
        Row: {
          created_at: string | null
          id: string
          mic_unique_identifier: string
          month: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          mic_unique_identifier: string
          month: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          mic_unique_identifier?: string
          month?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_flags_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_flags_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_flags_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_host_links: {
        Row: {
          created_at: string
          host_id: string
          mic_id: string
          role: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          host_id: string
          mic_id: string
          role?: string
          source?: string | null
        }
        Update: {
          created_at?: string
          host_id?: string
          mic_id?: string
          role?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mic_host_links_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "mic_host_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mic_host_links_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_host_links_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_host_links_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_host_people: {
        Row: {
          check_code: string
          confirm_token: string
          created_at: string
          email: string | null
          email_added_at: string | null
          id: string
          instagram: string | null
          monthly_text_ok_at: string | null
          name: string | null
          opted_out_at: string | null
          phone: string | null
          phone_verified_at: string | null
          source: string | null
          text_consent_at: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          check_code?: string
          confirm_token?: string
          created_at?: string
          email?: string | null
          email_added_at?: string | null
          id?: string
          instagram?: string | null
          monthly_text_ok_at?: string | null
          name?: string | null
          opted_out_at?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          source?: string | null
          text_consent_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          check_code?: string
          confirm_token?: string
          created_at?: string
          email?: string | null
          email_added_at?: string | null
          id?: string
          instagram?: string | null
          monthly_text_ok_at?: string | null
          name?: string | null
          opted_out_at?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          source?: string | null
          text_consent_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mic_host_people_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mic_host_people_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mic_hosts: {
        Row: {
          created_at: string
          id: string
          is_verified: boolean
          mic_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_verified?: boolean
          mic_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_verified?: boolean
          mic_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_hosts_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_hosts_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_hosts_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_hosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mic_hosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mic_map_promotions: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          ends_on: string
          id: string
          mic_id: string
          note: string | null
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          ends_on: string
          id?: string
          mic_id: string
          note?: string | null
          starts_on: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          ends_on?: string
          id?: string
          mic_id?: string
          note?: string | null
          starts_on?: string
        }
        Relationships: []
      }
      mic_memories: {
        Row: {
          body: string
          created_at: string
          hidden_at: string | null
          id: string
          kind: string
          mic_id: string
          reported_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          kind: string
          mic_id: string
          reported_at?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          kind?: string
          mic_id?: string
          reported_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_memories_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_memories_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_memories_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_of_the_day: {
        Row: {
          claim_date: string
          claimed_at: string
          claimed_by: string
          created_at: string
          id: string
          is_admin_locked: boolean
          mic_unique_identifier: string
        }
        ComputedFields: never
        Insert: {
          claim_date?: string
          claimed_at?: string
          claimed_by: string
          created_at?: string
          id?: string
          is_admin_locked?: boolean
          mic_unique_identifier: string
        }
        Update: {
          claim_date?: string
          claimed_at?: string
          claimed_by?: string
          created_at?: string
          id?: string
          is_admin_locked?: boolean
          mic_unique_identifier?: string
        }
        Relationships: []
      }
      mic_of_the_day_config: {
        Row: {
          days_ahead: number
          free_claims_per_host: number
          id: boolean
          increment_cents: number
          notify_url: string | null
          paid_from: string
          pay_by_hour: number
          price_cents: number
          redraw_pay_hours: number
          refund_under_minutes: number
          start_price_cents: number
        }
        ComputedFields: never
        Insert: {
          days_ahead?: number
          free_claims_per_host?: number
          id?: boolean
          increment_cents?: number
          notify_url?: string | null
          paid_from?: string
          pay_by_hour?: number
          price_cents?: number
          redraw_pay_hours?: number
          refund_under_minutes?: number
          start_price_cents?: number
        }
        Update: {
          days_ahead?: number
          free_claims_per_host?: number
          id?: boolean
          increment_cents?: number
          notify_url?: string | null
          paid_from?: string
          pay_by_hour?: number
          price_cents?: number
          redraw_pay_hours?: number
          refund_under_minutes?: number
          start_price_cents?: number
        }
        Relationships: []
      }
      mic_of_the_day_draw_log: {
        Row: {
          detail: string | null
          entry_count: number | null
          event: string
          happened_at: string
          id: number
          target_date: string
          winner_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          entry_count?: number | null
          event: string
          happened_at?: string
          id?: never
          target_date: string
          winner_entry_id?: string | null
        }
        Update: {
          detail?: string | null
          entry_count?: number | null
          event?: string
          happened_at?: string
          id?: never
          target_date?: string
          winner_entry_id?: string | null
        }
        Relationships: []
      }
      mic_of_the_day_entries: {
        Row: {
          created_at: string
          drawn_at: string | null
          host_user_id: string
          id: string
          listed_seconds: number | null
          live_from: string | null
          mic_id: string | null
          notified_at: string | null
          outbid_at: string | null
          paid_at: string | null
          pay_by: string | null
          price_paid_cents: number | null
          refund_cents: number | null
          refund_reason: string | null
          refunded_at: string | null
          source: string
          status: string
          stripe_payment_intent: string | null
          stripe_refund_id: string | null
          stripe_session_id: string | null
          target_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drawn_at?: string | null
          host_user_id: string
          id?: string
          listed_seconds?: number | null
          live_from?: string | null
          mic_id?: string | null
          notified_at?: string | null
          outbid_at?: string | null
          paid_at?: string | null
          pay_by?: string | null
          price_paid_cents?: number | null
          refund_cents?: number | null
          refund_reason?: string | null
          refunded_at?: string | null
          source?: string
          status?: string
          stripe_payment_intent?: string | null
          stripe_refund_id?: string | null
          stripe_session_id?: string | null
          target_date: string
        }
        Update: {
          created_at?: string
          drawn_at?: string | null
          host_user_id?: string
          id?: string
          listed_seconds?: number | null
          live_from?: string | null
          mic_id?: string | null
          notified_at?: string | null
          outbid_at?: string | null
          paid_at?: string | null
          pay_by?: string | null
          price_paid_cents?: number | null
          refund_cents?: number | null
          refund_reason?: string | null
          refunded_at?: string | null
          source?: string
          status?: string
          stripe_payment_intent?: string | null
          stripe_refund_id?: string | null
          stripe_session_id?: string | null
          target_date?: string
        }
        Relationships: []
      }
      mic_of_the_day_standing: {
        Row: {
          day_of_week: number
          mic_id: string
        }
        ComputedFields: never
        Insert: {
          day_of_week: number
          mic_id: string
        }
        Update: {
          day_of_week?: number
          mic_id?: string
        }
        Relationships: []
      }
      mic_playlist_items: {
        Row: {
          added_at: string
          id: string
          mic_unique_identifier: string
          notes: string | null
          order_index: number
          playlist_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          id?: string
          mic_unique_identifier: string
          notes?: string | null
          order_index?: number
          playlist_id: string
        }
        Update: {
          added_at?: string
          id?: string
          mic_unique_identifier?: string
          notes?: string | null
          order_index?: number
          playlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "mic_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      mic_playlists: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mic_rating_totals: {
        Row: {
          dislikes: number
          likes: number
          mic_unique_identifier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dislikes?: number
          likes?: number
          mic_unique_identifier: string
          updated_at?: string
        }
        Update: {
          dislikes?: number
          likes?: number
          mic_unique_identifier?: string
          updated_at?: string
        }
        Relationships: []
      }
      mic_reactions: {
        Row: {
          created_at: string
          id: string
          mic_id: string
          reaction_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_id: string
          reaction_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mic_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      mic_reports: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          kind: string
          message: string | null
          mic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          kind: string
          message?: string | null
          mic_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          kind?: string
          message?: string | null
          mic_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_reports_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_reports_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_reports_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_signup_events: {
        Row: {
          created_at: string
          event_date: string
          event_time: string | null
          host_id: string
          id: string
          is_active: boolean
          lineup_by_checkin: boolean
          mic_id: string
          notes: string | null
          signup_closes_at: string | null
          signup_mode: Database["public"]["Enums"]["signup_mode"]
          signup_opens_at: string | null
          spots_remaining: number
          total_spots: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_date: string
          event_time?: string | null
          host_id: string
          id?: string
          is_active?: boolean
          lineup_by_checkin?: boolean
          mic_id: string
          notes?: string | null
          signup_closes_at?: string | null
          signup_mode?: Database["public"]["Enums"]["signup_mode"]
          signup_opens_at?: string | null
          spots_remaining?: number
          total_spots?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_date?: string
          event_time?: string | null
          host_id?: string
          id?: string
          is_active?: boolean
          lineup_by_checkin?: boolean
          mic_id?: string
          notes?: string | null
          signup_closes_at?: string | null
          signup_mode?: Database["public"]["Enums"]["signup_mode"]
          signup_opens_at?: string | null
          spots_remaining?: number
          total_spots?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_signup_events_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "mic_hosts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mic_signup_events_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_signup_events_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_signup_events_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_signups: {
        Row: {
          created_at: string
          event_id: string
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          notes: string | null
          preferred_position: number | null
          signup_order: number | null
          status: Database["public"]["Enums"]["signup_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          notes?: string | null
          preferred_position?: number | null
          signup_order?: number | null
          status?: Database["public"]["Enums"]["signup_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          notes?: string | null
          preferred_position?: number | null
          signup_order?: number | null
          status?: Database["public"]["Enums"]["signup_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mic_signups_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "mic_signup_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mic_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mic_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mic_skips: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          mic_id: string
          reason: string | null
          skip_date: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          mic_id: string
          reason?: string | null
          skip_date: string
          source?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          mic_id?: string
          reason?: string | null
          skip_date?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_skips_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_skips_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_skips_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_verifications: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          mic_unique_identifier: string
          status: string | null
          user_id: string | null
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          mic_unique_identifier: string
          status?: string | null
          user_id?: string | null
          verified_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          mic_unique_identifier?: string
          status?: string | null
          user_id?: string | null
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mic_verifications_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_verifications_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_verifications_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      motd_nomination_votes: {
        Row: {
          created_at: string
          id: string
          nomination_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nomination_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nomination_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "motd_nomination_votes_nomination_id_fkey"
            columns: ["nomination_id"]
            isOneToOne: false
            referencedRelation: "motd_nomination_tallies"
            referencedColumns: ["nomination_id"]
          },
          {
            foreignKeyName: "motd_nomination_votes_nomination_id_fkey"
            columns: ["nomination_id"]
            isOneToOne: false
            referencedRelation: "motd_nominations"
            referencedColumns: ["id"]
          },
        ]
      }
      motd_nominations: {
        Row: {
          created_at: string
          id: string
          mic_unique_identifier: string
          nominated_by: string
          nomination_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_unique_identifier: string
          nominated_by: string
          nomination_date?: string
        }
        Update: {
          created_at?: string
          id?: string
          mic_unique_identifier?: string
          nominated_by?: string
          nomination_date?: string
        }
        Relationships: []
      }
      motd_weekly_defaults: {
        Row: {
          day_of_week: number
          id: string
          mic_unique_identifier: string
          notes: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          day_of_week: number
          id?: string
          mic_unique_identifier: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          day_of_week?: number
          id?: string
          mic_unique_identifier?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      nyc_comedy_shows: {
        Row: {
          active: boolean
          booker: string | null
          borough: string | null
          created_at: string
          day: string | null
          frequency: string
          frequency_custom_text: string | null
          id: string
          import_batch: string
          instagram_url: string | null
          location_detail: string | null
          notes: string | null
          show_name: string
          show_type: string | null
          start_time: string | null
          updated_at: string
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          booker?: string | null
          borough?: string | null
          created_at?: string
          day?: string | null
          frequency?: string
          frequency_custom_text?: string | null
          id?: string
          import_batch: string
          instagram_url?: string | null
          location_detail?: string | null
          notes?: string | null
          show_name: string
          show_type?: string | null
          start_time?: string | null
          updated_at?: string
          venue_name?: string | null
        }
        Update: {
          active?: boolean
          booker?: string | null
          borough?: string | null
          created_at?: string
          day?: string | null
          frequency?: string
          frequency_custom_text?: string | null
          id?: string
          import_batch?: string
          instagram_url?: string | null
          location_detail?: string | null
          notes?: string | null
          show_name?: string
          show_type?: string | null
          start_time?: string | null
          updated_at?: string
          venue_name?: string | null
        }
        Relationships: []
      }
      open_mics_historical: {
        Row: {
          active: boolean | null
          allow_number_picks: boolean
          aug_verification_status: string | null
          borough: string | null
          changes_updates: string | null
          city: string | null
          cost: string | null
          cover_image_url: string | null
          creator_id: string | null
          day: string | null
          default_total_spots: number | null
          description: string | null
          frequency: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          hosts_organizers: string | null
          inactive_at: string | null
          inactive_note: string | null
          inactive_reason: string | null
          is_comediq_run: boolean
          july_verification_status: string | null
          last_confirmed_at: string | null
          last_verified: string | null
          last_verified_at: string | null
          latest_end_time: string | null
          latitude: number | null
          legacy_tag: string | null
          location: string | null
          longitude: number | null
          map_bubble_color: string | null
          map_icon_url: string | null
          neighborhood: string | null
          open_mic: string
          other_rules: string | null
          price_per_slot: number | null
          sign_up_instructions: string | null
          signup_enabled: boolean
          signup_method: Database["public"]["Enums"]["signup_method"] | null
          signup_opens_days_before: number | null
          signup_opens_time: string | null
          signup_url: string | null
          slot_duration_minutes: number
          slots_enabled: boolean
          slug: string | null
          sms_response: string | null
          stage_time: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["mic_status"] | null
          submission_date: string | null
          tags: string[] | null
          unique_identifier: string
          venue_name: string | null
          venue_slug: string | null
          venue_type: string | null
          verification_count: number | null
          mic_public_row: Json | null
        }
        ComputedFields: "mic_public_row"
        Insert: {
          active?: boolean | null
          allow_number_picks?: boolean
          aug_verification_status?: string | null
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          cover_image_url?: string | null
          creator_id?: string | null
          day?: string | null
          default_total_spots?: number | null
          description?: string | null
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          geocoded_at?: string | null
          geocoding_match_address?: string | null
          geocoding_provider?: string | null
          geocoding_score?: number | null
          hosts_organizers?: string | null
          inactive_at?: string | null
          inactive_note?: string | null
          inactive_reason?: string | null
          is_comediq_run?: boolean
          july_verification_status?: string | null
          last_confirmed_at?: string | null
          last_verified?: string | null
          last_verified_at?: string | null
          latest_end_time?: string | null
          latitude?: number | null
          legacy_tag?: string | null
          location?: string | null
          longitude?: number | null
          map_bubble_color?: string | null
          map_icon_url?: string | null
          neighborhood?: string | null
          open_mic: string
          other_rules?: string | null
          price_per_slot?: number | null
          sign_up_instructions?: string | null
          signup_enabled?: boolean
          signup_method?: Database["public"]["Enums"]["signup_method"] | null
          signup_opens_days_before?: number | null
          signup_opens_time?: string | null
          signup_url?: string | null
          slot_duration_minutes?: number
          slots_enabled?: boolean
          slug?: string | null
          sms_response?: string | null
          stage_time?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["mic_status"] | null
          submission_date?: string | null
          tags?: string[] | null
          unique_identifier?: string
          venue_name?: string | null
          venue_slug?: string | null
          venue_type?: string | null
          verification_count?: number | null
        }
        Update: {
          active?: boolean | null
          allow_number_picks?: boolean
          aug_verification_status?: string | null
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          cover_image_url?: string | null
          creator_id?: string | null
          day?: string | null
          default_total_spots?: number | null
          description?: string | null
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          geocoded_at?: string | null
          geocoding_match_address?: string | null
          geocoding_provider?: string | null
          geocoding_score?: number | null
          hosts_organizers?: string | null
          inactive_at?: string | null
          inactive_note?: string | null
          inactive_reason?: string | null
          is_comediq_run?: boolean
          july_verification_status?: string | null
          last_confirmed_at?: string | null
          last_verified?: string | null
          last_verified_at?: string | null
          latest_end_time?: string | null
          latitude?: number | null
          legacy_tag?: string | null
          location?: string | null
          longitude?: number | null
          map_bubble_color?: string | null
          map_icon_url?: string | null
          neighborhood?: string | null
          open_mic?: string
          other_rules?: string | null
          price_per_slot?: number | null
          sign_up_instructions?: string | null
          signup_enabled?: boolean
          signup_method?: Database["public"]["Enums"]["signup_method"] | null
          signup_opens_days_before?: number | null
          signup_opens_time?: string | null
          signup_url?: string | null
          slot_duration_minutes?: number
          slots_enabled?: boolean
          slug?: string | null
          sms_response?: string | null
          stage_time?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["mic_status"] | null
          submission_date?: string | null
          tags?: string[] | null
          unique_identifier?: string
          venue_name?: string | null
          venue_slug?: string | null
          venue_type?: string | null
          verification_count?: number | null
        }
        Relationships: []
      }
      open_mics_requests: {
        Row: {
          borough: string | null
          changes_updates: string | null
          city: string | null
          cost: string | null
          created_at: string | null
          date: string | null
          day: string | null
          frequency: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text: string | null
          host_phone: string | null
          hosts_organizers: string | null
          latest_end_time: string | null
          location: string | null
          mic_id: string | null
          neighborhood: string | null
          open_mic: string | null
          other_rules: string | null
          reviewed: boolean
          show_title: string | null
          sign_up_instructions: string | null
          signup_method: Database["public"]["Enums"]["signup_method"] | null
          signup_url: string | null
          stage_time: string | null
          status: string | null
          time: string | null
          unique_identifier: string
          user_id: string | null
          venue_name: string | null
          venue_type: string | null
        }
        ComputedFields: never
        Insert: {
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          created_at?: string | null
          date?: string | null
          day?: string | null
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          host_phone?: string | null
          hosts_organizers?: string | null
          latest_end_time?: string | null
          location?: string | null
          mic_id?: string | null
          neighborhood?: string | null
          open_mic?: string | null
          other_rules?: string | null
          reviewed?: boolean
          show_title?: string | null
          sign_up_instructions?: string | null
          signup_method?: Database["public"]["Enums"]["signup_method"] | null
          signup_url?: string | null
          stage_time?: string | null
          status?: string | null
          time?: string | null
          unique_identifier?: string
          user_id?: string | null
          venue_name?: string | null
          venue_type?: string | null
        }
        Update: {
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          created_at?: string | null
          date?: string | null
          day?: string | null
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          host_phone?: string | null
          hosts_organizers?: string | null
          latest_end_time?: string | null
          location?: string | null
          mic_id?: string | null
          neighborhood?: string | null
          open_mic?: string | null
          other_rules?: string | null
          reviewed?: boolean
          show_title?: string | null
          sign_up_instructions?: string | null
          signup_method?: Database["public"]["Enums"]["signup_method"] | null
          signup_url?: string | null
          stage_time?: string | null
          status?: string | null
          time?: string | null
          unique_identifier?: string
          user_id?: string | null
          venue_name?: string | null
          venue_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "open_mics_requests_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "open_mics_requests_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "open_mics_requests_mic_id_fkey"
            columns: ["mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "open_mics_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "open_mics_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pending_mic_submissions: {
        Row: {
          active: boolean | null
          borough: string | null
          changes_updates: string | null
          city: string | null
          cost: string | null
          day: string | null
          id: string
          last_verified: string | null
          location: string | null
          open_mic: string | null
          stage_time: string | null
          start_time: string | null
          status: string | null
          submitted_at: string | null
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          day?: string | null
          id?: string
          last_verified?: string | null
          location?: string | null
          open_mic?: string | null
          stage_time?: string | null
          start_time?: string | null
          status?: string | null
          submitted_at?: string | null
          venue_name?: string | null
        }
        Update: {
          active?: boolean | null
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          day?: string | null
          id?: string
          last_verified?: string | null
          location?: string | null
          open_mic?: string | null
          stage_time?: string | null
          start_time?: string | null
          status?: string | null
          submitted_at?: string | null
          venue_name?: string | null
        }
        Relationships: []
      }
      point_transactions: {
        Row: {
          amount: number
          created_at: string | null
          id: string
          mic_unique_identifier: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          id?: string
          mic_unique_identifier: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          id?: string
          mic_unique_identifier?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_transactions_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "point_transactions_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "point_transactions_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      points_ledger: {
        Row: {
          action_type: string
          amount: number
          created_at: string
          id: string
          metadata: Json | null
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          amount: number
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string | null
          user_id: string
        }
        Update: {
          action_type?: string
          amount?: number
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "points_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "points_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profile_custom_shows: {
        Row: {
          borough: string | null
          created_at: string
          date: string | null
          id: string
          last_modified: string | null
          notes: string | null
          profile_id: string | null
          schedule_type: Database["public"]["Enums"]["schedule_type"]
          stage_time_minutes: number | null
          title: string | null
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          borough?: string | null
          created_at?: string
          date?: string | null
          id?: string
          last_modified?: string | null
          notes?: string | null
          profile_id?: string | null
          schedule_type?: Database["public"]["Enums"]["schedule_type"]
          stage_time_minutes?: number | null
          title?: string | null
          venue?: string | null
        }
        Update: {
          borough?: string | null
          created_at?: string
          date?: string | null
          id?: string
          last_modified?: string | null
          notes?: string | null
          profile_id?: string | null
          schedule_type?: Database["public"]["Enums"]["schedule_type"]
          stage_time_minutes?: number | null
          title?: string | null
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_custom_shows_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profile_custom_shows_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profile_open_mics: {
        Row: {
          created_at: string
          custom_stage_time: number | null
          id: string
          last_modified: string | null
          notes: string | null
          open_mic_id: string | null
          profile_id: string | null
          schedule_type: Database["public"]["Enums"]["schedule_type"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_stage_time?: number | null
          id?: string
          last_modified?: string | null
          notes?: string | null
          open_mic_id?: string | null
          profile_id?: string | null
          schedule_type?: Database["public"]["Enums"]["schedule_type"] | null
        }
        Update: {
          created_at?: string
          custom_stage_time?: number | null
          id?: string
          last_modified?: string | null
          notes?: string | null
          open_mic_id?: string | null
          profile_id?: string | null
          schedule_type?: Database["public"]["Enums"]["schedule_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_open_mics_open_mic_id_fkey"
            columns: ["open_mic_id"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "profile_open_mics_open_mic_id_fkey"
            columns: ["open_mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "profile_open_mics_open_mic_id_fkey"
            columns: ["open_mic_id"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "profile_open_mics_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profile_open_mics_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          bio: string | null
          created_at: string
          credit: string | null
          credits_balance: number
          featured_videos: string[]
          headshot_url: string | null
          id: string
          instagram: string | null
          isadmin: boolean
          map_theme: string
          phone: string | null
          points_balance: number
          stage_name: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_plan: string
          tight5_url: string | null
          tiktok: string | null
          updated_at: string | null
          user_id: string
          username: string | null
          years_performing: number | null
          youtube: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          credit?: string | null
          credits_balance?: number
          featured_videos?: string[]
          headshot_url?: string | null
          id?: string
          instagram?: string | null
          isadmin?: boolean
          map_theme?: string
          phone?: string | null
          points_balance?: number
          stage_name?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_plan?: string
          tight5_url?: string | null
          tiktok?: string | null
          updated_at?: string | null
          user_id: string
          username?: string | null
          years_performing?: number | null
          youtube?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          credit?: string | null
          credits_balance?: number
          featured_videos?: string[]
          headshot_url?: string | null
          id?: string
          instagram?: string | null
          isadmin?: boolean
          map_theme?: string
          phone?: string | null
          points_balance?: number
          stage_name?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_plan?: string
          tight5_url?: string | null
          tiktok?: string | null
          updated_at?: string | null
          user_id?: string
          username?: string | null
          years_performing?: number | null
          youtube?: string | null
        }
        Relationships: []
      }
      recordings: {
        Row: {
          ai_summary: Json | null
          created_at: string
          file_url: string | null
          id: string
          lat_long: string | null
          performance_metrics: Json | null
          scheduled_cleanup_at: string | null
          status: Database["public"]["Enums"]["recording_status"]
          title: string
          transcription: string | null
          user_id: string
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          ai_summary?: Json | null
          created_at?: string
          file_url?: string | null
          id?: string
          lat_long?: string | null
          performance_metrics?: Json | null
          scheduled_cleanup_at?: string | null
          status?: Database["public"]["Enums"]["recording_status"]
          title: string
          transcription?: string | null
          user_id: string
          venue_name?: string | null
        }
        Update: {
          ai_summary?: Json | null
          created_at?: string
          file_url?: string | null
          id?: string
          lat_long?: string | null
          performance_metrics?: Json | null
          scheduled_cleanup_at?: string | null
          status?: Database["public"]["Enums"]["recording_status"]
          title?: string
          transcription?: string | null
          user_id?: string
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recordings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "recordings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          kind: string
          name: string
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind: string
          name: string
          referrer_id?: string
          status?: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          name?: string
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      role_openings: {
        Row: {
          compensation_amount: number | null
          compensation_details: string | null
          compensation_type: Database["public"]["Enums"]["compensation_type"]
          created_at: string | null
          experience_level:
            | Database["public"]["Enums"]["experience_level"]
            | null
          id: string
          is_custom_role: boolean | null
          posting_id: string
          requirements: string | null
          role_category: Database["public"]["Enums"]["role_category"]
          role_type: string
          spots_available: number | null
          spots_filled: number | null
          stage_time_minutes: number | null
          status: Database["public"]["Enums"]["posting_status"] | null
        }
        ComputedFields: never
        Insert: {
          compensation_amount?: number | null
          compensation_details?: string | null
          compensation_type: Database["public"]["Enums"]["compensation_type"]
          created_at?: string | null
          experience_level?:
            | Database["public"]["Enums"]["experience_level"]
            | null
          id?: string
          is_custom_role?: boolean | null
          posting_id: string
          requirements?: string | null
          role_category: Database["public"]["Enums"]["role_category"]
          role_type: string
          spots_available?: number | null
          spots_filled?: number | null
          stage_time_minutes?: number | null
          status?: Database["public"]["Enums"]["posting_status"] | null
        }
        Update: {
          compensation_amount?: number | null
          compensation_details?: string | null
          compensation_type?: Database["public"]["Enums"]["compensation_type"]
          created_at?: string | null
          experience_level?:
            | Database["public"]["Enums"]["experience_level"]
            | null
          id?: string
          is_custom_role?: boolean | null
          posting_id?: string
          requirements?: string | null
          role_category?: Database["public"]["Enums"]["role_category"]
          role_type?: string
          spots_available?: number | null
          spots_filled?: number | null
          stage_time_minutes?: number | null
          status?: Database["public"]["Enums"]["posting_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "role_openings_posting_id_fkey"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "show_postings"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_mics: {
        Row: {
          created_at: string
          id: string
          mic_unique_identifier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_unique_identifier: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mic_unique_identifier?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_shows: {
        Row: {
          created_at: string | null
          id: string
          posting_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          posting_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          posting_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_shows_posting_id_fkey"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "show_postings"
            referencedColumns: ["id"]
          },
        ]
      }
      show_episode_private: {
        Row: {
          chat_screenshot_url: string | null
          created_at: string
          group_chat_url: string | null
          minutes_over: number | null
          notes: string | null
          show_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chat_screenshot_url?: string | null
          created_at?: string
          group_chat_url?: string | null
          minutes_over?: number | null
          notes?: string | null
          show_id: string
          updated_at?: string
        }
        Update: {
          chat_screenshot_url?: string | null
          created_at?: string
          group_chat_url?: string | null
          minutes_over?: number | null
          notes?: string | null
          show_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_episode_private_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: true
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_episode_private_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: true
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_episodes: {
        Row: {
          audience_count: number | null
          created_at: string
          dropbox_url: string | null
          hosted_by: string | null
          show_id: string
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_count?: number | null
          created_at?: string
          dropbox_url?: string | null
          hosted_by?: string | null
          show_id: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          audience_count?: number | null
          created_at?: string
          dropbox_url?: string | null
          hosted_by?: string | null
          show_id?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_episodes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: true
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_episodes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: true
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_flags: {
        Row: {
          created_at: string
          id: string
          month: string
          show_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          show_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          show_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_flags_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_flags_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_lineup: {
        Row: {
          actual_order: number | null
          comic_name: string
          comic_user_id: string | null
          created_at: string
          id: string
          instagram_handle: string | null
          off_stage_at: string | null
          planned_order: number | null
          show_id: string
        }
        ComputedFields: never
        Insert: {
          actual_order?: number | null
          comic_name: string
          comic_user_id?: string | null
          created_at?: string
          id?: string
          instagram_handle?: string | null
          off_stage_at?: string | null
          planned_order?: number | null
          show_id: string
        }
        Update: {
          actual_order?: number | null
          comic_name?: string
          comic_user_id?: string | null
          created_at?: string
          id?: string
          instagram_handle?: string | null
          off_stage_at?: string | null
          planned_order?: number | null
          show_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_lineup_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_lineup_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_lineup_private: {
        Row: {
          entry_id: string
          notes: string | null
          reaction: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          entry_id: string
          notes?: string | null
          reaction?: number | null
          updated_at?: string
        }
        Update: {
          entry_id?: string
          notes?: string | null
          reaction?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_lineup_private_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: true
            referencedRelation: "show_lineup"
            referencedColumns: ["id"]
          },
        ]
      }
      show_parse_requests: {
        Row: {
          created_at: string
          id: number
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          key: string
        }
        Update: {
          created_at?: string
          id?: never
          key?: string
        }
        Relationships: []
      }
      show_postings: {
        Row: {
          application_deadline: string | null
          boost_expires_at: string | null
          borough: string | null
          call_time: string | null
          created_at: string | null
          description: string | null
          expected_audience: number | null
          id: string
          is_boosted: boolean | null
          is_featured: boolean | null
          producer_id: string
          show_date: string
          show_time: string | null
          show_type: string | null
          status: Database["public"]["Enums"]["posting_status"] | null
          title: string
          updated_at: string | null
          venue_address: string | null
          venue_name: string
        }
        ComputedFields: never
        Insert: {
          application_deadline?: string | null
          boost_expires_at?: string | null
          borough?: string | null
          call_time?: string | null
          created_at?: string | null
          description?: string | null
          expected_audience?: number | null
          id?: string
          is_boosted?: boolean | null
          is_featured?: boolean | null
          producer_id: string
          show_date: string
          show_time?: string | null
          show_type?: string | null
          status?: Database["public"]["Enums"]["posting_status"] | null
          title: string
          updated_at?: string | null
          venue_address?: string | null
          venue_name: string
        }
        Update: {
          application_deadline?: string | null
          boost_expires_at?: string | null
          borough?: string | null
          call_time?: string | null
          created_at?: string | null
          description?: string | null
          expected_audience?: number | null
          id?: string
          is_boosted?: boolean | null
          is_featured?: boolean | null
          producer_id?: string
          show_date?: string
          show_time?: string | null
          show_type?: string | null
          status?: Database["public"]["Enums"]["posting_status"] | null
          title?: string
          updated_at?: string | null
          venue_address?: string | null
          venue_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_postings_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "show_postings_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      show_promo_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          kind: string
          max_uses: number | null
          note: string | null
          series_id: string | null
          show_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          note?: string | null
          series_id?: string | null
          show_id?: string | null
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          note?: string | null
          series_id?: string | null
          show_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "show_promo_codes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_promo_codes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_promo_codes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_promo_codes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_reservations: {
        Row: {
          cancelled_at: string | null
          checked_in_at: string | null
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          instagram_handle: string | null
          laughpass: boolean
          name: string | null
          party_size: number
          promo_code: string | null
          reminder_morning_at: string | null
          reminder_soon_at: string | null
          show_id: string | null
          source: string
          story_due_at: string | null
          story_posted: boolean
          ticket_code: string | null
          ticket_no: number | null
          ticket_serial: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          checked_in_at?: string | null
          claimed_at?: string | null
          created_at?: string
          email: string
          id?: string
          instagram_handle?: string | null
          laughpass?: boolean
          name?: string | null
          party_size?: number
          promo_code?: string | null
          reminder_morning_at?: string | null
          reminder_soon_at?: string | null
          show_id?: string | null
          source?: string
          story_due_at?: string | null
          story_posted?: boolean
          ticket_code?: string | null
          ticket_no?: number | null
          ticket_serial?: number | null
          user_id?: string | null
        }
        Update: {
          cancelled_at?: string | null
          checked_in_at?: string | null
          claimed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          instagram_handle?: string | null
          laughpass?: boolean
          name?: string | null
          party_size?: number
          promo_code?: string | null
          reminder_morning_at?: string | null
          reminder_soon_at?: string | null
          show_id?: string | null
          source?: string
          story_due_at?: string | null
          story_posted?: boolean
          ticket_code?: string | null
          ticket_no?: number | null
          ticket_serial?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "show_reservations_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_reservations_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_reviews: {
        Row: {
          attended_date: string
          created_at: string
          favorite_comedian: string | null
          id: string
          rating: number
          review_text: string | null
          show_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attended_date: string
          created_at?: string
          favorite_comedian?: string | null
          id?: string
          rating: number
          review_text?: string | null
          show_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attended_date?: string
          created_at?: string
          favorite_comedian?: string | null
          id?: string
          rating?: number
          review_text?: string | null
          show_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_reviews_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_reviews_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      show_rsvps: {
        Row: {
          created_at: string
          id: string
          party_size: number
          show_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          party_size?: number
          show_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          party_size?: number
          show_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "show_rsvps_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "show_rsvps_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_purchases: {
        Row: {
          created_at: string
          email: string | null
          id: string
          quantity: number
          show_id: string
          status: string
          stripe_checkout_id: string | null
          stripe_payment_id: string | null
          total_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          quantity?: number
          show_id: string
          status?: string
          stripe_checkout_id?: string | null
          stripe_payment_id?: string | null
          total_cents: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          quantity?: number
          show_id?: string
          status?: string
          stripe_checkout_id?: string | null
          stripe_payment_id?: string | null
          total_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_purchases_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_purchases_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "showtn_next_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      user_admin: {
        Row: {
          is_admin: boolean | null
          phone: string | null
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          is_admin?: boolean | null
          phone?: string | null
          user_id: string
          username?: string | null
        }
        Update: {
          is_admin?: boolean | null
          phone?: string | null
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_admin_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_admin_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      user_job_roles: {
        Row: {
          company_name: string | null
          created_at: string | null
          id: string
          is_verified_producer: boolean | null
          producer_bio: string | null
          role: Database["public"]["Enums"]["job_board_role"]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          created_at?: string | null
          id?: string
          is_verified_producer?: boolean | null
          producer_bio?: string | null
          role?: Database["public"]["Enums"]["job_board_role"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          company_name?: string | null
          created_at?: string | null
          id?: string
          is_verified_producer?: boolean | null
          producer_bio?: string | null
          role?: Database["public"]["Enums"]["job_board_role"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_mic_checkins: {
        Row: {
          accuracy_meters: number | null
          checked_in_at: string
          checkin_date: string
          distance_meters: number | null
          id: string
          is_verified: boolean
          latitude: number | null
          longitude: number | null
          mic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_meters?: number | null
          checked_in_at?: string
          checkin_date?: string
          distance_meters?: number | null
          id?: string
          is_verified?: boolean
          latitude?: number | null
          longitude?: number | null
          mic_id: string
          user_id: string
        }
        Update: {
          accuracy_meters?: number | null
          checked_in_at?: string
          checkin_date?: string
          distance_meters?: number | null
          id?: string
          is_verified?: boolean
          latitude?: number | null
          longitude?: number | null
          mic_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_mic_ratings: {
        Row: {
          created_at: string
          id: string
          mic_unique_identifier: string
          rating: Database["public"]["Enums"]["rating_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_unique_identifier: string
          rating: Database["public"]["Enums"]["rating_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mic_unique_identifier?: string
          rating?: Database["public"]["Enums"]["rating_type"]
          user_id?: string
        }
        Relationships: []
      }
      user_notes: {
        Row: {
          content: string | null
          created_at: string | null
          id: string
          is_draft: boolean | null
          title: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string | null
          id?: string
          is_draft?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string | null
          id?: string
          is_draft?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_onboarding_responses: {
        Row: {
          created_at: string
          id: string
          mic_or_show_name: string | null
          primary_use: Database["public"]["Enums"]["app_role"]
          runs_open_mic: boolean
          runs_show: boolean
          updated_at: string
          user_id: string
          wants_listing_promo: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_or_show_name?: string | null
          primary_use: Database["public"]["Enums"]["app_role"]
          runs_open_mic?: boolean
          runs_show?: boolean
          updated_at?: string
          user_id: string
          wants_listing_promo?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          mic_or_show_name?: string | null
          primary_use?: Database["public"]["Enums"]["app_role"]
          runs_open_mic?: boolean
          runs_show?: boolean
          updated_at?: string
          user_id?: string
          wants_listing_promo?: boolean
        }
        Relationships: []
      }
      user_plans: {
        Row: {
          created_at: string
          id: string
          mic_unique_identifier: string
          planned_date: string
          status: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mic_unique_identifier: string
          planned_date: string
          status?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mic_unique_identifier?: string
          planned_date?: string
          status?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_plans_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "user_plans_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "user_plans_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      user_points: {
        Row: {
          points: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          points?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          points?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_visits: {
        Row: {
          id: number
          user_id: string | null
          visit_date: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          user_id?: string | null
          visit_date?: string
        }
        Update: {
          id?: number
          user_id?: string | null
          visit_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      venue_deals: {
        Row: {
          bar_split_pct: number | null
          door_price_cents: number | null
          id: string
          minimum_cents: number | null
          minimum_hours: number | null
          notes: string | null
          producer_split_pct: number | null
          reported_at: string
          reported_by: string
          show_type: string
          status: string
          venue_slug: string
          venue_split_pct: number | null
        }
        ComputedFields: never
        Insert: {
          bar_split_pct?: number | null
          door_price_cents?: number | null
          id?: string
          minimum_cents?: number | null
          minimum_hours?: number | null
          notes?: string | null
          producer_split_pct?: number | null
          reported_at?: string
          reported_by?: string
          show_type?: string
          status?: string
          venue_slug: string
          venue_split_pct?: number | null
        }
        Update: {
          bar_split_pct?: number | null
          door_price_cents?: number | null
          id?: string
          minimum_cents?: number | null
          minimum_hours?: number | null
          notes?: string | null
          producer_split_pct?: number | null
          reported_at?: string
          reported_by?: string
          show_type?: string
          status?: string
          venue_slug?: string
          venue_split_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_deals_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venue_history_v1"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_deals_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venue_history_v2"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_deals_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venue_history_v3"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_deals_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["slug"]
          },
        ]
      }
      venue_outreach: {
        Row: {
          contact_email: string | null
          contact_ig: string | null
          contact_name: string | null
          id: string
          notes: string | null
          open_to_new: string
          updated_at: string
          updated_by: string | null
          venue_slug: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_ig?: string | null
          contact_name?: string | null
          id?: string
          notes?: string | null
          open_to_new?: string
          updated_at?: string
          updated_by?: string | null
          venue_slug: string
        }
        Update: {
          contact_email?: string | null
          contact_ig?: string | null
          contact_name?: string | null
          id?: string
          notes?: string | null
          open_to_new?: string
          updated_at?: string
          updated_by?: string | null
          venue_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venue_history_v1"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venue_history_v2"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venue_history_v3"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["slug"]
          },
        ]
      }
      venue_revival_comments: {
        Row: {
          body: string | null
          created_at: string
          hidden_at: string | null
          id: string
          reported_at: string | null
          status: string
          user_id: string
          venue_slug: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          hidden_at?: string | null
          id?: string
          reported_at?: string | null
          status: string
          user_id?: string
          venue_slug: string
        }
        Update: {
          body?: string | null
          created_at?: string
          hidden_at?: string | null
          id?: string
          reported_at?: string | null
          status?: string
          user_id?: string
          venue_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_revival_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profile_display"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "venue_revival_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "venue_revival_comments_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venue_history_v1"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_revival_comments_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venue_history_v2"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_revival_comments_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venue_history_v3"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_revival_comments_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["slug"]
          },
        ]
      }
      venue_sources: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          created_at: string
          id: string
          is_active: boolean
          notes: string | null
          permission_status: string
          source_key: string
          updated_at: string
          venue_name: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          permission_status?: string
          source_key: string
          updated_at?: string
          venue_name: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          permission_status?: string
          source_key?: string
          updated_at?: string
          venue_name?: string
        }
        Relationships: []
      }
      venues: {
        Row: {
          address: string | null
          borough: string | null
          city: string | null
          created_at: string
          email: string | null
          id: string
          instagram: string | null
          latitude: number | null
          longitude: number | null
          name: string
          neighborhood: string | null
          phone: string | null
          slug: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          borough?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          id?: string
          instagram?: string | null
          latitude?: number | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          phone?: string | null
          slug: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          borough?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          id?: string
          instagram?: string | null
          latitude?: number | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          phone?: string | null
          slug?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          created_at: string | null
          email: string
          id: number
          instagram_handle: string | null
          monthly_spend: number | null
          name: string
          open_mics_per_month: number | null
          phone: string | null
          years_in_comedy: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          id?: number
          instagram_handle?: string | null
          monthly_spend?: number | null
          name: string
          open_mics_per_month?: number | null
          phone?: string | null
          years_in_comedy?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: number
          instagram_handle?: string | null
          monthly_spend?: number | null
          name?: string
          open_mics_per_month?: number | null
          phone?: string | null
          years_in_comedy?: string | null
        }
        Relationships: []
      }
      waitlist_signups: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          plan_type: string
          referral_code: string | null
          referred_by: string | null
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name?: string
          plan_type?: string
          referral_code?: string | null
          referred_by?: string | null
          zip_code?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          plan_type?: string
          referral_code?: string | null
          referred_by?: string | null
          zip_code?: string | null
        }
        Relationships: []
      }
      weekly_top_mics: {
        Row: {
          borough: string | null
          cost: string | null
          created_at: string
          day: string | null
          id: string
          like_count: number
          mic_name: string
          mic_unique_identifier: string
          neighborhood: string | null
          rank: number
          start_time: string | null
          venue_name: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          borough?: string | null
          cost?: string | null
          created_at?: string
          day?: string | null
          id?: string
          like_count?: number
          mic_name: string
          mic_unique_identifier: string
          neighborhood?: string | null
          rank: number
          start_time?: string | null
          venue_name?: string | null
          week_start?: string
        }
        Update: {
          borough?: string | null
          cost?: string | null
          created_at?: string
          day?: string | null
          id?: string
          like_count?: number
          mic_name?: string
          mic_unique_identifier?: string
          neighborhood?: string | null
          rank?: number
          start_time?: string | null
          venue_name?: string | null
          week_start?: string
        }
        Relationships: []
      }
      work_history: {
        Row: {
          application_id: string | null
          borough: string | null
          compensation_amount: number | null
          compensation_type:
            | Database["public"]["Enums"]["compensation_type"]
            | null
          completed_at: string | null
          confirmed_by_producer: boolean | null
          created_at: string | null
          id: string
          posting_id: string | null
          producer_id: string | null
          producer_notes: string | null
          producer_rating: number | null
          role_category: Database["public"]["Enums"]["role_category"]
          role_id: string | null
          role_type: string
          show_date: string
          show_title: string
          show_type: string | null
          stage_time_minutes: number | null
          user_id: string
          venue_address: string | null
          venue_name: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          borough?: string | null
          compensation_amount?: number | null
          compensation_type?:
            | Database["public"]["Enums"]["compensation_type"]
            | null
          completed_at?: string | null
          confirmed_by_producer?: boolean | null
          created_at?: string | null
          id?: string
          posting_id?: string | null
          producer_id?: string | null
          producer_notes?: string | null
          producer_rating?: number | null
          role_category: Database["public"]["Enums"]["role_category"]
          role_id?: string | null
          role_type: string
          show_date: string
          show_title: string
          show_type?: string | null
          stage_time_minutes?: number | null
          user_id: string
          venue_address?: string | null
          venue_name: string
        }
        Update: {
          application_id?: string | null
          borough?: string | null
          compensation_amount?: number | null
          compensation_type?:
            | Database["public"]["Enums"]["compensation_type"]
            | null
          completed_at?: string | null
          confirmed_by_producer?: boolean | null
          created_at?: string | null
          id?: string
          posting_id?: string | null
          producer_id?: string | null
          producer_notes?: string | null
          producer_rating?: number | null
          role_category?: Database["public"]["Enums"]["role_category"]
          role_id?: string | null
          role_type?: string
          show_date?: string
          show_title?: string
          show_type?: string | null
          stage_time_minutes?: number | null
          user_id?: string
          venue_address?: string | null
          venue_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_history_posting_id_fkey"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "show_postings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_history_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "role_openings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      ad_click_counts: {
        Row: {
          ad_id: string | null
          click_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ad_clicks_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "banner_ads"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_revenue_summary: {
        Row: {
          active_ads_count: number | null
          total_clicks: number | null
          total_revenue: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mic_comment_counts: {
        Row: {
          comment_count: number | null
          mic_unique_identifier: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      mic_host_parse_v1: {
        Row: {
          email: string | null
          handle: string | null
          mic_id: string | null
          name: string | null
          role: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      mic_latest_verification: {
        Row: {
          mic_unique_identifier: string | null
          user_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "mic_verifications_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "mics_skipping_this_week"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_verifications_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_display"
            referencedColumns: ["unique_identifier"]
          },
          {
            foreignKeyName: "mic_verifications_mic_unique_identifier_fkey"
            columns: ["mic_unique_identifier"]
            isOneToOne: false
            referencedRelation: "open_mics_historical"
            referencedColumns: ["unique_identifier"]
          },
        ]
      }
      mic_like_counts: {
        Row: {
          dislikes: number | null
          likes: number | null
          mic_unique_identifier: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      mic_saved_counts: {
        Row: {
          mic_unique_identifier: string | null
          saved_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mics_skipping_this_week: {
        Row: {
          day: string | null
          open_mic: string | null
          reason: string | null
          skip_date: string | null
          skips_this_week: boolean | null
          unique_identifier: string | null
          venue_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      motd_nomination_tallies: {
        Row: {
          created_at: string | null
          mic_unique_identifier: string | null
          nominated_by: string | null
          nomination_date: string | null
          nomination_id: string | null
          vote_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      open_mics_display: {
        Row: {
          active: boolean | null
          borough: string | null
          changes_updates: string | null
          city: string | null
          cost: string | null
          day: string | null
          end_time_display: string | null
          hosts_organizers: string | null
          last_verified: string | null
          last_verified_display: string | null
          latest_end_time: string | null
          location: string | null
          neighborhood: string | null
          open_mic: string | null
          other_rules: string | null
          sign_up_instructions: string | null
          signup_enabled: boolean | null
          sms_response: string | null
          stage_time: string | null
          start_time: string | null
          start_time_display: string | null
          unique_identifier: string | null
          venue_name: string | null
          venue_type: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          day?: string | null
          end_time_display?: string | null
          hosts_organizers?: string | null
          last_verified?: string | null
          last_verified_display?: string | null
          latest_end_time?: string | null
          location?: string | null
          neighborhood?: string | null
          open_mic?: string | null
          other_rules?: string | null
          sign_up_instructions?: string | null
          signup_enabled?: boolean | null
          sms_response?: string | null
          stage_time?: string | null
          start_time?: string | null
          start_time_display?: string | null
          unique_identifier?: string | null
          venue_name?: string | null
          venue_type?: string | null
        }
        Update: {
          active?: boolean | null
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          day?: string | null
          end_time_display?: string | null
          hosts_organizers?: string | null
          last_verified?: string | null
          last_verified_display?: string | null
          latest_end_time?: string | null
          location?: string | null
          neighborhood?: string | null
          open_mic?: string | null
          other_rules?: string | null
          sign_up_instructions?: string | null
          signup_enabled?: boolean | null
          sms_response?: string | null
          stage_time?: string | null
          start_time?: string | null
          start_time_display?: string | null
          unique_identifier?: string | null
          venue_name?: string | null
          venue_type?: string | null
        }
        Relationships: []
      }
      profile_display: {
        Row: {
          stage_name: string | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          stage_name?: string | null
          user_id?: string | null
          username?: string | null
        }
        Update: {
          stage_name?: string | null
          user_id?: string | null
          username?: string | null
        }
        Relationships: []
      }
      showtn_next_shows: {
        Row: {
          city: string | null
          description: string | null
          id: string | null
          image_url: string | null
          is_featured: boolean | null
          laughpass_free_ticket: boolean | null
          neighborhood: string | null
          show_date: string | null
          ticket_price: string | null
          ticket_url: string | null
          tier: string | null
          title: string | null
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          city?: never
          description?: string | null
          id?: string | null
          image_url?: string | null
          is_featured?: never
          laughpass_free_ticket?: never
          neighborhood?: string | null
          show_date?: never
          ticket_price?: string | null
          ticket_url?: never
          tier?: never
          title?: string | null
          venue?: string | null
        }
        Update: {
          city?: never
          description?: string | null
          id?: string | null
          image_url?: string | null
          is_featured?: never
          laughpass_free_ticket?: never
          neighborhood?: string | null
          show_date?: never
          ticket_price?: string | null
          ticket_url?: never
          tier?: never
          title?: string | null
          venue?: string | null
        }
        Relationships: []
      }
      venue_history_v1: {
        Row: {
          address: string | null
          borough: string | null
          currently_running: boolean | null
          days_listed: number | null
          first_listed_at: string | null
          has_comediq_run: boolean | null
          last_active_at: string | null
          last_mic_active: boolean | null
          last_mic_day: string | null
          last_mic_ended_at: string | null
          last_mic_ended_reason: string | null
          last_mic_name: string | null
          last_mic_time: string | null
          latitude: number | null
          longitude: number | null
          name: string | null
          neighborhood: string | null
          slug: string | null
          total_open_mics: number | null
          total_shows: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      venue_history_v2: {
        Row: {
          active_last_verified_at: string | null
          address: string | null
          borough: string | null
          comediq_signup: boolean | null
          currently_running: boolean | null
          days_listed: number | null
          first_listed_at: string | null
          has_comediq_run: boolean | null
          last_active_at: string | null
          last_mic_active: boolean | null
          last_mic_day: string | null
          last_mic_ended_at: string | null
          last_mic_ended_reason: string | null
          last_mic_name: string | null
          last_mic_time: string | null
          latitude: number | null
          longitude: number | null
          name: string | null
          neighborhood: string | null
          slug: string | null
          total_open_mics: number | null
          total_shows: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      venue_history_v3: {
        Row: {
          active_last_verified_at: string | null
          address: string | null
          borough: string | null
          comediq_signup: boolean | null
          currently_running: boolean | null
          days_listed: number | null
          first_listed_at: string | null
          has_comediq_run: boolean | null
          last_active_at: string | null
          last_mic_active: boolean | null
          last_mic_day: string | null
          last_mic_ended_at: string | null
          last_mic_ended_reason: string | null
          last_mic_inactive_at: string | null
          last_mic_inactive_note: string | null
          last_mic_inactive_reason: string | null
          last_mic_name: string | null
          last_mic_time: string | null
          latitude: number | null
          longitude: number | null
          name: string | null
          neighborhood: string | null
          slug: string | null
          total_open_mics: number | null
          total_shows: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      venue_open_to_new_v1: {
        Row: {
          open_to_new: string | null
          venue_slug: string | null
        }
        ComputedFields: never
        Insert: {
          open_to_new?: string | null
          venue_slug?: string | null
        }
        Update: {
          open_to_new?: string | null
          venue_slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venue_history_v1"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venue_history_v2"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venue_history_v3"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_outreach_venue_slug_fkey"
            columns: ["venue_slug"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["slug"]
          },
        ]
      }
    }
    Functions: {
      add_mic_memory: {
        Args: { p_body: string; p_kind: string; p_mic: string }
        Returns: undefined
      }
      add_open_mic: {
        Args: { p: Json }
        Returns: {
          active: boolean | null
          allow_number_picks: boolean
          aug_verification_status: string | null
          borough: string | null
          changes_updates: string | null
          city: string | null
          cost: string | null
          cover_image_url: string | null
          creator_id: string | null
          day: string | null
          default_total_spots: number | null
          description: string | null
          frequency: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          hosts_organizers: string | null
          inactive_at: string | null
          inactive_note: string | null
          inactive_reason: string | null
          is_comediq_run: boolean
          july_verification_status: string | null
          last_confirmed_at: string | null
          last_verified: string | null
          last_verified_at: string | null
          latest_end_time: string | null
          latitude: number | null
          legacy_tag: string | null
          location: string | null
          longitude: number | null
          map_bubble_color: string | null
          map_icon_url: string | null
          neighborhood: string | null
          open_mic: string
          other_rules: string | null
          price_per_slot: number | null
          sign_up_instructions: string | null
          signup_enabled: boolean
          signup_method: Database["public"]["Enums"]["signup_method"] | null
          signup_opens_days_before: number | null
          signup_opens_time: string | null
          signup_url: string | null
          slot_duration_minutes: number
          slots_enabled: boolean
          slug: string | null
          sms_response: string | null
          stage_time: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["mic_status"] | null
          submission_date: string | null
          tags: string[] | null
          unique_identifier: string
          venue_name: string | null
          venue_slug: string | null
          venue_type: string | null
          verification_count: number | null
        }
        SetofOptions: {
          from: "*"
          to: "open_mics_historical"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_cancel_mic: {
        Args: { p_mic: string; p_note?: string; p_reason: string }
        Returns: undefined
      }
      admin_deactivate_flagged_mic: {
        Args: { p_mic_unique_identifier: string }
        Returns: Json
      }
      admin_handle_mic_report: { Args: { p_id: string }; Returns: undefined }
      admin_mic_reports: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_mics_reported_over: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_mics_said_over: { Args: Record<PropertyKey, never>; Returns: Json }
      approve_mic_claims_v1: {
        Args: { p_claim_ids: string[] }
        Returns: number
      }
      archive_past_signup_events: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      award_mic_point: {
        Args: {
          p_amount: number
          p_mic_unique_identifier: string
          p_type: string
          p_user_id: string
        }
        Returns: undefined
      }
      backfill_mic_host_people: {
        Args: Record<PropertyKey, never>
        Returns: {
          hosts_added: number
          links_added: number
        }[]
      }
      cancel_mic: {
        Args: { p_mic: string; p_note?: string; p_reason: string }
        Returns: undefined
      }
      cancel_show_reservation: { Args: { p_code: string }; Returns: string }
      check_in_mic: {
        Args: {
          p_accuracy_meters?: number
          p_latitude: number
          p_longitude: number
          p_mic_unique_identifier: string
        }
        Returns: Json
      }
      check_in_show_reservation: {
        Args: { p_id: string; p_in?: boolean }
        Returns: string
      }
      checkin_distance_meters: {
        Args: { p_lat1: number; p_lat2: number; p_lng1: number; p_lng2: number }
        Returns: number
      }
      claim_lineup_position: {
        Args: { p_position: number; p_signup_id: string }
        Returns: number
      }
      claim_mic_host: {
        Args: { p_mic_id: string }
        Returns: {
          created_at: string
          id: string
          is_verified: boolean
          mic_id: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "mic_hosts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_mic_hosts: { Args: { p_mic_ids: string[] }; Returns: Json }
      claim_ticket: {
        Args: { p_code: string }
        Returns: {
          cancelled_at: string | null
          checked_in_at: string | null
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          instagram_handle: string | null
          laughpass: boolean
          name: string | null
          party_size: number
          promo_code: string | null
          reminder_morning_at: string | null
          reminder_soon_at: string | null
          show_id: string | null
          source: string
          story_due_at: string | null
          story_posted: boolean
          ticket_code: string | null
          ticket_no: number | null
          ticket_serial: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "show_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_mic: { Args: { p_mic_unique_identifier: string }; Returns: Json }
      confirm_mic_anyone: { Args: { p_mic: string }; Returns: Json }
      confirm_mic_status: {
        Args: { p_mic_id: string; p_outcome: string }
        Returns: Json
      }
      email_account_status: { Args: { p_email: string }; Returns: string }
      email_exists: { Args: { p_email: string }; Returns: boolean }
      ensure_weekly_signup_events: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      find_show_promo_code: {
        Args: { p_code: string; p_show_id: string }
        Returns: {
          active: boolean
          code: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          kind: string
          max_uses: number | null
          note: string | null
          series_id: string | null
          show_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "show_promo_codes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      flag_memory: { Args: { p_id: string }; Returns: string }
      flag_mic_memory: { Args: { p_id: string }; Returns: string }
      generate_ticket_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_event_lineup: {
        Args: { p_event_id: string }
        Returns: {
          checked_in_at: string
          display_name: string
          lineup_position: number
          signed_up_at: string
          signup_id: string
          user_id: string
        }[]
      }
      get_event_lineup_v2: {
        Args: { p_event_id: string }
        Returns: {
          checked_in_at: string
          display_name: string
          lineup_position: number
          preferred_position: number
          signed_up_at: string
          signup_id: string
          user_id: string
        }[]
      }
      get_event_slots: {
        Args: { p_event_id: string }
        Returns: {
          checked_in: boolean
          display_name: string
          signup_id: string
          slot_number: number
          user_id: string
        }[]
      }
      get_mic_like_counts: {
        Args: { min_likes?: number; row_limit?: number }
        Returns: {
          dislikes: number
          likes: number
          mic_unique_identifier: string
        }[]
      }
      get_or_create_signup_event: {
        Args: { p_event_date: string; p_event_time?: string; p_mic_id: string }
        Returns: {
          created_at: string
          event_date: string
          event_time: string | null
          host_id: string
          id: string
          is_active: boolean
          lineup_by_checkin: boolean
          mic_id: string
          notes: string | null
          signup_closes_at: string | null
          signup_mode: Database["public"]["Enums"]["signup_mode"]
          signup_opens_at: string | null
          spots_remaining: number
          total_spots: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "mic_signup_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_or_create_signup_event_v2: {
        Args: { p_event_date: string; p_event_time?: string; p_mic_id: string }
        Returns: {
          created_at: string
          event_date: string
          event_time: string | null
          host_id: string
          id: string
          is_active: boolean
          lineup_by_checkin: boolean
          mic_id: string
          notes: string | null
          signup_closes_at: string | null
          signup_mode: Database["public"]["Enums"]["signup_mode"]
          signup_opens_at: string | null
          spots_remaining: number
          total_spots: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "mic_signup_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_or_create_system_host: {
        Args: { mic_id_param: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hide_my_revival_comment: { Args: { p_id: string }; Returns: boolean }
      host_check_board: { Args: Record<PropertyKey, never>; Returns: Json }
      host_check_board_v2: { Args: Record<PropertyKey, never>; Returns: Json }
      host_check_change: {
        Args: { p_host: string; p_open: boolean }
        Returns: boolean
      }
      host_check_claim: { Args: { p_host: string }; Returns: boolean }
      host_check_contact: {
        Args: { p_email?: string; p_host: string; p_phone?: string }
        Returns: Json
      }
      host_check_link: { Args: { p_host: string }; Returns: string }
      host_check_month: { Args: { p_month: string }; Returns: Json }
      host_check_save: {
        Args: {
          p_action: string
          p_host: string
          p_note?: string
          p_off?: Json
          p_reply?: string
        }
        Returns: Json
      }
      host_check_states: { Args: Record<PropertyKey, never>; Returns: Json }
      host_check_taken: {
        Args: { p_host: string; p_user: string }
        Returns: boolean
      }
      host_check_undo: { Args: { p_host: string }; Returns: boolean }
      host_confirm_load: {
        Args: { p_token: string }
        Returns: {
          email: string
          instagram: string
          mics: Json
          name: string
          phone: string
          texts_on: boolean
        }[]
      }
      host_confirm_save: {
        Args: {
          p_consent: boolean
          p_email: string
          p_instagram: string
          p_name: string
          p_off?: string[]
          p_phone: string
          p_token: string
        }
        Returns: string
      }
      host_end_mic_v1: {
        Args: { p_mic: string; p_note?: string }
        Returns: undefined
      }
      host_link_answer: {
        Args: { p_answers: Json; p_code: string }
        Returns: Json
      }
      host_link_extra: {
        Args: {
          p_code: string
          p_email?: string
          p_name?: string
          p_note?: string
          p_phone?: string
        }
        Returns: undefined
      }
      host_link_load: { Args: { p_code: string }; Returns: Json }
      host_link_since: { Args: { p_host: string }; Returns: string }
      host_phone_e164: { Args: { p_phone: string }; Returns: string }
      host_set_lineup_position: {
        Args: { p_position: number; p_signup_id: string }
        Returns: number
      }
      host_set_mic_bubble_color: {
        Args: { p_color: string; p_mic_id: string }
        Returns: undefined
      }
      host_set_mic_cover: {
        Args: { p_cover_url: string; p_mic_id: string }
        Returns: undefined
      }
      host_set_mic_icon: {
        Args: { p_icon_url: string; p_mic_id: string }
        Returns: undefined
      }
      host_set_mic_slots: {
        Args: {
          p_mic_id: string
          p_slot_minutes: number
          p_total_spots: number
        }
        Returns: number
      }
      host_set_show_welcomes_comedians: {
        Args: { p_show_id: string; p_welcome: boolean }
        Returns: undefined
      }
      host_update_mics: {
        Args: { p_fields: Json; p_mic_ids: string[] }
        Returns: number
      }
      is_checked_in_for_event: {
        Args: { p_event_id: string; p_user_id: string }
        Returns: boolean
      }
      is_current_user_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_malev_show_title: { Args: { p_title: string }; Returns: boolean }
      is_mic_admin: { Args: { p_mic_id: string }; Returns: boolean }
      is_show_producer: { Args: { p_show: string }; Returns: boolean }
      join_show_waitlist: {
        Args: { p_email: string }
        Returns: {
          cancelled_at: string | null
          checked_in_at: string | null
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          instagram_handle: string | null
          laughpass: boolean
          name: string | null
          party_size: number
          promo_code: string | null
          reminder_morning_at: string | null
          reminder_soon_at: string | null
          show_id: string | null
          source: string
          story_due_at: string | null
          story_posted: boolean
          ticket_code: string | null
          ticket_no: number | null
          ticket_serial: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "show_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lineup_slot_count: { Args: { p_event_id: string }; Returns: number }
      live_map_promotions: {
        Args: Record<PropertyKey, never>
        Returns: {
          mic_id: string
        }[]
      }
      log_visit: {
        Args: {
          p_path?: string
          p_referrer?: string
          p_source?: string
          p_visitor_id: string
        }
        Returns: undefined
      }
      malev_reminders_due: {
        Args: Record<PropertyKey, never>
        Returns: {
          doors_time: string
          email: string
          kind: string
          name: string
          reservation_id: string
          show_date: string
          show_time: string
          ticket_code: string
          ticket_serial: number
          venue_address: string
          venue_name: string
        }[]
      }
      malev_show_number: { Args: { p_show_id: string }; Returns: number }
      mark_malev_reminder_sent: {
        Args: { p_id: string; p_kind: string }
        Returns: undefined
      }
      mark_mic_no_response: {
        Args: { p_mic_id: string; p_reason?: string }
        Returns: string
      }
      mic_changes: {
        Args: Record<PropertyKey, never>
        Returns: {
          day: string
          field: string
          kind: string
          mic_id: string
          name: string
          neighborhood: string
          new_value: string
          old_value: string
          on_date: string
          reason: string
          slug: string
          start_time: string
          venue: string
        }[]
      }
      mic_confirmed_by: { Args: { p_mic: string }; Returns: Json }
      mic_confirmed_by_v2: { Args: { p_mic: string }; Returns: Json }
      mic_graveyard: { Args: { p_venue?: string }; Returns: Json }
      mic_has_verified_host: { Args: { p_mic_id: string }; Returns: boolean }
      mic_minutes_label: { Args: { total: number }; Returns: string }
      mic_public_row: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["open_mics_historical"]["Row"],
            Database["public"]["Tables"]["open_mics_historical"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      mic_status_board: { Args: Record<PropertyKey, never>; Returns: Json }
      mic_time_minutes: { Args: { t: string }; Returns: number }
      mics_reported_over: { Args: Record<PropertyKey, never>; Returns: Json }
      motd_admin_set_day: {
        Args: { p_action: string; p_date: string; p_mic_id?: string }
        Returns: Json
      }
      motd_check_claim: {
        Args: { p_date: string; p_mic_id: string; p_user: string }
        Returns: undefined
      }
      motd_claim_free: {
        Args: { p_date: string; p_mic_id: string }
        Returns: Json
      }
      motd_draw: { Args: { p_date: string }; Returns: string }
      motd_enter: { Args: { p_date: string; p_mic_id: string }; Returns: Json }
      motd_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      motd_mark_paid: {
        Args: {
          p_amount_cents: number
          p_entry_id: string
          p_payment_intent: string
          p_session_id: string
        }
        Returns: Json
      }
      motd_mark_refunded: {
        Args: { p_entry_id: string; p_refund_id: string }
        Returns: undefined
      }
      motd_mic_is_out: {
        Args: { p_date: string; p_mic_id: string }
        Returns: boolean
      }
      motd_resolve: {
        Args: { p_date: string }
        Returns: {
          entry_id: string
          holder_price_cents: number
          holder_user_id: string
          mic_id: string
          price_cents: number
          source: string
          state: string
        }[]
      }
      motd_runs_on: {
        Args: { p_date: string; p_mic_id: string }
        Returns: boolean
      }
      motd_start_bid: {
        Args: { p_date: string; p_mic_id: string; p_user: string }
        Returns: Json
      }
      motd_tick: { Args: Record<PropertyKey, never>; Returns: Json }
      motd_today: { Args: Record<PropertyKey, never>; Returns: string }
      motd_week: { Args: Record<PropertyKey, never>; Returns: Json }
      next_malev_show: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_restriction: string | null
          allows_rsvp: boolean | null
          borough: string | null
          confirm_active_agreed: boolean
          created_at: string
          description: string | null
          doors_time: string | null
          expected_audience: number | null
          external_ticket_url: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          host_name: string | null
          id: string
          image_url: string | null
          instagram_handle: string | null
          is_active: boolean | null
          is_featured: boolean | null
          is_independently_produced: boolean | null
          is_paid: boolean | null
          is_recurring: boolean | null
          last_confirmed_active_at: string | null
          latitude: number | null
          laughpass_free_ticket: boolean
          laughpass_ticket_limit: number | null
          lineup: string | null
          longitude: number | null
          parent_show_id: string | null
          price_cents: number | null
          producer_ig_handle: string | null
          recurrence_day: string | null
          recurrence_pattern: string | null
          rsvp_count: number | null
          show_date: string
          show_number_base: number | null
          show_number_base_date: string | null
          show_time: string | null
          show_type: string | null
          showtn_discount_code: string | null
          showtn_discount_type: string | null
          showtn_discount_value: number | null
          showtn_eligible: boolean | null
          showtn_offer_description: string | null
          source: string | null
          source_event_id: string | null
          source_platform: string | null
          source_url: string | null
          status: string | null
          submitted_by: string | null
          ticket_price: string | null
          ticket_url: string | null
          title: string
          updated_at: string
          venue_address: string | null
          venue_name: string
          verified: boolean | null
          welcomes_comedians: boolean
        }
        SetofOptions: {
          from: "*"
          to: "audience_shows"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      normalize_mic_time: { Args: { t: string }; Returns: string }
      owns_show: { Args: { p_show_id: string }; Returns: boolean }
      parse_last_verified: { Args: { t: string }; Returns: string }
      pick_lineup_slot: {
        Args: { p_event_id: string; p_slot: number }
        Returns: Json
      }
      promo_code_uses: { Args: { p_code_id: string }; Returns: number }
      publish_show: {
        Args: { p: Json }
        Returns: {
          age_restriction: string | null
          allows_rsvp: boolean | null
          borough: string | null
          confirm_active_agreed: boolean
          created_at: string
          description: string | null
          doors_time: string | null
          expected_audience: number | null
          external_ticket_url: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          host_name: string | null
          id: string
          image_url: string | null
          instagram_handle: string | null
          is_active: boolean | null
          is_featured: boolean | null
          is_independently_produced: boolean | null
          is_paid: boolean | null
          is_recurring: boolean | null
          last_confirmed_active_at: string | null
          latitude: number | null
          laughpass_free_ticket: boolean
          laughpass_ticket_limit: number | null
          lineup: string | null
          longitude: number | null
          parent_show_id: string | null
          price_cents: number | null
          producer_ig_handle: string | null
          recurrence_day: string | null
          recurrence_pattern: string | null
          rsvp_count: number | null
          show_date: string
          show_number_base: number | null
          show_number_base_date: string | null
          show_time: string | null
          show_type: string | null
          showtn_discount_code: string | null
          showtn_discount_type: string | null
          showtn_discount_value: number | null
          showtn_eligible: boolean | null
          showtn_offer_description: string | null
          source: string | null
          source_event_id: string | null
          source_platform: string | null
          source_url: string | null
          status: string | null
          submitted_by: string | null
          ticket_price: string | null
          ticket_url: string | null
          title: string
          updated_at: string
          venue_address: string | null
          venue_name: string
          verified: boolean | null
          welcomes_comedians: boolean
        }
        SetofOptions: {
          from: "*"
          to: "audience_shows"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reconfirm_mic_night: { Args: { p_mic_id: string }; Returns: Json }
      refresh_mic_rating_total: {
        Args: { p_mic_unique_identifier: string }
        Returns: undefined
      }
      report_mic: { Args: { p_mic_unique_identifier: string }; Returns: Json }
      report_mic_with_message: {
        Args: { p_kind: string; p_message?: string; p_mic: string }
        Returns: Json
      }
      report_revival_comment: { Args: { p_id: string }; Returns: boolean }
      reserve_show_spot: {
        Args: {
          p_email: string
          p_instagram_handle?: string
          p_name: string
          p_party_size?: number
          p_promo_code?: string
          p_show_id: string
        }
        Returns: {
          cancelled_at: string | null
          checked_in_at: string | null
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          instagram_handle: string | null
          laughpass: boolean
          name: string | null
          party_size: number
          promo_code: string | null
          reminder_morning_at: string | null
          reminder_soon_at: string | null
          show_id: string | null
          source: string
          story_due_at: string | null
          story_posted: boolean
          ticket_code: string | null
          ticket_no: number | null
          ticket_serial: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "show_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reserve_show_ticket: {
        Args: {
          p_email: string
          p_instagram_handle?: string
          p_name: string
          p_party_size?: number
          p_promo_code?: string
          p_show_id: string
          p_use_laughpass?: boolean
        }
        Returns: {
          cancelled_at: string | null
          checked_in_at: string | null
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          instagram_handle: string | null
          laughpass: boolean
          name: string | null
          party_size: number
          promo_code: string | null
          reminder_morning_at: string | null
          reminder_soon_at: string | null
          show_id: string | null
          source: string
          story_due_at: string | null
          story_posted: boolean
          ticket_code: string | null
          ticket_no: number | null
          ticket_serial: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "show_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reserve_show_ticket_v2: {
        Args: {
          p_email: string
          p_instagram_handle?: string
          p_name: string
          p_party_size?: number
          p_promo_code?: string
          p_show_id: string
          p_use_laughpass?: boolean
        }
        Returns: {
          cancelled_at: string | null
          checked_in_at: string | null
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          instagram_handle: string | null
          laughpass: boolean
          name: string | null
          party_size: number
          promo_code: string | null
          reminder_morning_at: string | null
          reminder_soon_at: string | null
          show_id: string | null
          source: string
          story_due_at: string | null
          story_posted: boolean
          ticket_code: string | null
          ticket_no: number | null
          ticket_serial: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "show_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_motd_for: { Args: { target_date: string }; Returns: string }
      set_mic_skip_this_week: {
        Args: { p_mic_id: string; p_reason?: string; p_skip?: boolean }
        Returns: string
      }
      show_number: { Args: { p_show_id: string }; Returns: number }
      show_ticket_for_key: {
        Args: { p_key: string }
        Returns: {
          cancelled_at: string
          checked_in_at: string
          doors_time: string
          id: string
          laughpass: boolean
          name: string
          party_size: number
          show_date: string
          show_id: string
          show_number: number
          show_time: string
          show_title: string
          source: string
          ticket_code: string
          ticket_no: number
          ticket_serial: number
          user_id: string
          venue_address: string
          venue_name: string
        }[]
      }
      signup_opens_at_for: {
        Args: { p_event_date: string; p_mic_id: string }
        Returns: string
      }
      skip_mic_night: { Args: { p_mic_id: string }; Returns: Json }
      slugify_text: { Args: { t: string }; Returns: string }
      storytime_due_at: { Args: { p_date: string }; Returns: string }
      update_own_mic_presentation: {
        Args: {
          p_cover_image_url?: string
          p_description?: string
          p_map_icon_url?: string
          p_mic_id: string
          p_tags?: string[]
        }
        Returns: undefined
      }
      update_own_mic_presentation_v1: {
        Args: {
          p_cover_image_url?: string
          p_description?: string
          p_map_icon_url?: string
          p_mic_id: string
          p_tags?: string[]
        }
        Returns: undefined
      }
      update_own_show: {
        Args: { p: Json; p_scope?: string; p_show_id: string }
        Returns: {
          age_restriction: string | null
          allows_rsvp: boolean | null
          borough: string | null
          confirm_active_agreed: boolean
          created_at: string
          description: string | null
          doors_time: string | null
          expected_audience: number | null
          external_ticket_url: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          host_name: string | null
          id: string
          image_url: string | null
          instagram_handle: string | null
          is_active: boolean | null
          is_featured: boolean | null
          is_independently_produced: boolean | null
          is_paid: boolean | null
          is_recurring: boolean | null
          last_confirmed_active_at: string | null
          latitude: number | null
          laughpass_free_ticket: boolean
          laughpass_ticket_limit: number | null
          lineup: string | null
          longitude: number | null
          parent_show_id: string | null
          price_cents: number | null
          producer_ig_handle: string | null
          recurrence_day: string | null
          recurrence_pattern: string | null
          rsvp_count: number | null
          show_date: string
          show_number_base: number | null
          show_number_base_date: string | null
          show_time: string | null
          show_type: string | null
          showtn_discount_code: string | null
          showtn_discount_type: string | null
          showtn_discount_value: number | null
          showtn_eligible: boolean | null
          showtn_offer_description: string | null
          source: string | null
          source_event_id: string | null
          source_platform: string | null
          source_url: string | null
          status: string | null
          submitted_by: string | null
          ticket_price: string | null
          ticket_url: string | null
          title: string
          updated_at: string
          venue_address: string | null
          venue_name: string
          verified: boolean | null
          welcomes_comedians: boolean
        }
        SetofOptions: {
          from: "*"
          to: "audience_shows"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      visitor_counts: {
        Args: { p_days?: number }
        Returns: {
          app: number
          day: string
          total: number
          web: number
        }[]
      }
      visitor_sources: {
        Args: { p_days?: number }
        Returns: {
          kind: string
          label: string
          visits: number
        }[]
      }
    }
    Enums: {
      app_role: "performer" | "host" | "showrunner" | "admin"
      application_status:
        | "pending"
        | "accepted"
        | "declined"
        | "withdrawn"
        | "waitlisted"
        | "completed"
        | "no_show"
      compensation_type:
        | "paid"
        | "unpaid"
        | "door_split"
        | "bringer"
        | "stage_time"
        | "tip_jar"
        | "negotiable"
      experience_level: "beginner" | "intermediate" | "experienced" | "pro"
      job_board_role: "producer" | "talent" | "both"
      mic_frequency:
        | "weekly"
        | "bi_weekly"
        | "1st_of_month"
        | "2nd_of_month"
        | "3rd_of_month"
        | "4th_of_month"
        | "last_of_month"
        | "one_off"
        | "custom"
      mic_status: "trial" | "verified" | "pending"
      posting_status: "open" | "filled" | "cancelled" | "draft"
      rating_type: "like" | "dislike"
      recording_status: "video_active" | "processing" | "audio_archived"
      relation_type: "liked" | "upcoming" | "past"
      role_category: "performer" | "crew"
      schedule_type: "upcoming" | "completed" | "cancelled"
      signup_method: "in_person" | "online" | "comediq_slots" | "other"
      signup_mode: "first_come" | "lottery" | "bucket"
      signup_status: "confirmed" | "waitlist" | "lottery_pending" | "cancelled"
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
      app_role: ["performer", "host", "showrunner", "admin"],
      application_status: [
        "pending",
        "accepted",
        "declined",
        "withdrawn",
        "waitlisted",
        "completed",
        "no_show",
      ],
      compensation_type: [
        "paid",
        "unpaid",
        "door_split",
        "bringer",
        "stage_time",
        "tip_jar",
        "negotiable",
      ],
      experience_level: ["beginner", "intermediate", "experienced", "pro"],
      job_board_role: ["producer", "talent", "both"],
      mic_frequency: [
        "weekly",
        "bi_weekly",
        "1st_of_month",
        "2nd_of_month",
        "3rd_of_month",
        "4th_of_month",
        "last_of_month",
        "one_off",
        "custom",
      ],
      mic_status: ["trial", "verified", "pending"],
      posting_status: ["open", "filled", "cancelled", "draft"],
      rating_type: ["like", "dislike"],
      recording_status: ["video_active", "processing", "audio_archived"],
      relation_type: ["liked", "upcoming", "past"],
      role_category: ["performer", "crew"],
      schedule_type: ["upcoming", "completed", "cancelled"],
      signup_method: ["in_person", "online", "comediq_slots", "other"],
      signup_mode: ["first_come", "lottery", "bucket"],
      signup_status: ["confirmed", "waitlist", "lottery_pending", "cancelled"],
    },
  },
} as const
