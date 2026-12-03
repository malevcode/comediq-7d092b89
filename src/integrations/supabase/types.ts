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
          latitude: number | null
          lineup: string | null
          longitude: number | null
          parent_show_id: string | null
          price_cents: number | null
          producer_ig_handle: string | null
          recurrence_day: string | null
          recurrence_pattern: string | null
          rsvp_count: number | null
          show_date: string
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
        }
        Insert: {
          age_restriction?: string | null
          allows_rsvp?: boolean | null
          borough?: string | null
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
          latitude?: number | null
          lineup?: string | null
          longitude?: number | null
          parent_show_id?: string | null
          price_cents?: number | null
          producer_ig_handle?: string | null
          recurrence_day?: string | null
          recurrence_pattern?: string | null
          rsvp_count?: number | null
          show_date: string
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
        }
        Update: {
          age_restriction?: string | null
          allows_rsvp?: boolean | null
          borough?: string | null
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
          latitude?: number | null
          lineup?: string | null
          longitude?: number | null
          parent_show_id?: string | null
          price_cents?: number | null
          producer_ig_handle?: string | null
          recurrence_day?: string | null
          recurrence_pattern?: string | null
          rsvp_count?: number | null
          show_date?: string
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
        }
        Relationships: [
          {
            foreignKeyName: "audience_shows_parent_show_id_fkey"
            columns: ["parent_show_id"]
            isOneToOne: false
            referencedRelation: "audience_shows"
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
          mic_snapshot: Json
          mic_unique_identifier: string
          notes: string | null
          pick_type: string
          rank: number
          status: string
          updated_at: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          feature_date: string
          headline?: string | null
          id?: string
          mic_snapshot: Json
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
          mic_snapshot?: Json
          mic_unique_identifier?: string
          notes?: string | null
          pick_type?: string
          rank?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      gcal_clicks: {
        Row: {
          created_at: string
          id: number
          user_id: string | null
        }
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
      mic_comments: {
        Row: {
          comment_text: string
          created_at: string
          id: string
          mic_unique_identifier: string
          updated_at: string
          user_id: string
        }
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
      mic_confirmations: {
        Row: {
          created_at: string | null
          id: string
          mic_unique_identifier: string
          month: string
          user_id: string
        }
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
      mic_flags: {
        Row: {
          created_at: string | null
          id: string
          mic_unique_identifier: string
          month: string
          user_id: string
        }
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
      mic_hosts: {
        Row: {
          created_at: string
          id: string
          is_verified: boolean
          mic_id: string
          updated_at: string
          user_id: string
        }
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
      mic_playlist_items: {
        Row: {
          added_at: string
          id: string
          mic_unique_identifier: string
          notes: string | null
          order_index: number
          playlist_id: string
        }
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
      mic_signup_events: {
        Row: {
          created_at: string
          event_date: string
          event_time: string | null
          host_id: string
          id: string
          is_active: boolean
          mic_id: string
          notes: string | null
          signup_closes_at: string | null
          signup_mode: Database["public"]["Enums"]["signup_mode"]
          signup_opens_at: string | null
          spots_remaining: number
          total_spots: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          event_date: string
          event_time?: string | null
          host_id: string
          id?: string
          is_active?: boolean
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
          signup_order: number | null
          status: Database["public"]["Enums"]["signup_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event_id: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          notes?: string | null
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
          frequency: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          hosts_organizers: string | null
          july_verification_status: string | null
          last_confirmed_at: string | null
          last_verified: string | null
          last_verified_at: string | null
          latest_end_time: string | null
          latitude: number | null
          legacy_tag: string | null
          location: string | null
          longitude: number | null
          neighborhood: string | null
          open_mic: string
          other_rules: string | null
          price_per_slot: number | null
          sign_up_instructions: string | null
          signup_enabled: boolean
          signup_method: Database["public"]["Enums"]["signup_method"] | null
          signup_url: string | null
          slot_duration_minutes: number
          slots_enabled: boolean
          slug: string | null
          sms_response: string | null
          stage_time: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["mic_status"] | null
          submission_date: string | null
          unique_identifier: string
          venue_name: string | null
          venue_slug: string | null
          venue_type: string | null
          verification_count: number | null
        }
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
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          geocoded_at?: string | null
          geocoding_match_address?: string | null
          geocoding_provider?: string | null
          geocoding_score?: number | null
          hosts_organizers?: string | null
          july_verification_status?: string | null
          last_confirmed_at?: string | null
          last_verified?: string | null
          last_verified_at?: string | null
          latest_end_time?: string | null
          latitude?: number | null
          legacy_tag?: string | null
          location?: string | null
          longitude?: number | null
          neighborhood?: string | null
          open_mic: string
          other_rules?: string | null
          price_per_slot?: number | null
          sign_up_instructions?: string | null
          signup_enabled?: boolean
          signup_method?: Database["public"]["Enums"]["signup_method"] | null
          signup_url?: string | null
          slot_duration_minutes?: number
          slots_enabled?: boolean
          slug?: string | null
          sms_response?: string | null
          stage_time?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["mic_status"] | null
          submission_date?: string | null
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
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          geocoded_at?: string | null
          geocoding_match_address?: string | null
          geocoding_provider?: string | null
          geocoding_score?: number | null
          hosts_organizers?: string | null
          july_verification_status?: string | null
          last_confirmed_at?: string | null
          last_verified?: string | null
          last_verified_at?: string | null
          latest_end_time?: string | null
          latitude?: number | null
          legacy_tag?: string | null
          location?: string | null
          longitude?: number | null
          neighborhood?: string | null
          open_mic?: string
          other_rules?: string | null
          price_per_slot?: number | null
          sign_up_instructions?: string | null
          signup_enabled?: boolean
          signup_method?: Database["public"]["Enums"]["signup_method"] | null
          signup_url?: string | null
          slot_duration_minutes?: number
          slots_enabled?: boolean
          slug?: string | null
          sms_response?: string | null
          stage_time?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["mic_status"] | null
          submission_date?: string | null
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
          frequency: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text: string | null
          host_phone: string | null
          hosts_organizers: string | null
          latest_end_time: string | null
          location: string | null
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
        Insert: {
          borough?: string | null
          changes_updates?: string | null
          city?: string | null
          cost?: string | null
          created_at?: string | null
          date?: string | null
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          host_phone?: string | null
          hosts_organizers?: string | null
          latest_end_time?: string | null
          location?: string | null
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
          frequency?: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text?: string | null
          host_phone?: string | null
          hosts_organizers?: string | null
          latest_end_time?: string | null
          location?: string | null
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
          headshot_url: string | null
          id: string
          isadmin: boolean
          phone: string | null
          points_balance: number
          stage_name: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_plan: string
          updated_at: string | null
          user_id: string
          username: string | null
          years_performing: number | null
        }
        Insert: {
          bio?: string | null
          created_at?: string
          credit?: string | null
          credits_balance?: number
          headshot_url?: string | null
          id?: string
          isadmin?: boolean
          phone?: string | null
          points_balance?: number
          stage_name?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_plan?: string
          updated_at?: string | null
          user_id: string
          username?: string | null
          years_performing?: number | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          credit?: string | null
          credits_balance?: number
          headshot_url?: string | null
          id?: string
          isadmin?: boolean
          phone?: string | null
          points_balance?: number
          stage_name?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_plan?: string
          updated_at?: string | null
          user_id?: string
          username?: string | null
          years_performing?: number | null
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
        ]
      }
      user_admin: {
        Row: {
          is_admin: boolean | null
          phone: string | null
          user_id: string
          username: string | null
        }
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
          checked_in_at: string
          checkin_date: string
          id: string
          mic_id: string
          user_id: string
        }
        Insert: {
          checked_in_at?: string
          checkin_date?: string
          id?: string
          mic_id: string
          user_id: string
        }
        Update: {
          checked_in_at?: string
          checkin_date?: string
          id?: string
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
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          neighborhood: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          borough?: string | null
          city?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          borough?: string | null
          city?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          slug?: string
          updated_at?: string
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
        Relationships: []
      }
      mic_comment_counts: {
        Row: {
          comment_count: number | null
          mic_unique_identifier: string | null
        }
        Relationships: []
      }
      mic_latest_verification: {
        Row: {
          mic_unique_identifier: string | null
          user_id: string | null
          verified_at: string | null
        }
        Relationships: [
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
        Relationships: []
      }
      mic_saved_counts: {
        Row: {
          mic_unique_identifier: string | null
          saved_count: number | null
        }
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
    }
    Functions: {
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
      }
      add_open_mic: {
        Args: { p: Json }
        Returns: {
          active: boolean | null
          aug_verification_status: string | null
          borough: string | null
          changes_updates: string | null
          city: string | null
          cost: string | null
          cover_image_url: string | null
          creator_id: string | null
          day: string | null
          frequency: Database["public"]["Enums"]["mic_frequency"] | null
          frequency_custom_text: string | null
          geocoded_at: string | null
          geocoding_match_address: string | null
          geocoding_provider: string | null
          geocoding_score: number | null
          hosts_organizers: string | null
          july_verification_status: string | null
          last_confirmed_at: string | null
          last_verified: string | null
          last_verified_at: string | null
          latest_end_time: string | null
          latitude: number | null
          legacy_tag: string | null
          location: string | null
          longitude: number | null
          neighborhood: string | null
          open_mic: string
          other_rules: string | null
          price_per_slot: number | null
          sign_up_instructions: string | null
          signup_enabled: boolean
          signup_method: Database["public"]["Enums"]["signup_method"] | null
          signup_url: string | null
          slot_duration_minutes: number
          slots_enabled: boolean
          slug: string | null
          sms_response: string | null
          stage_time: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["mic_status"] | null
          submission_date: string | null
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
      admin_deactivate_flagged_mic: {
        Args: { p_mic_unique_identifier: string }
        Returns: Json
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
      confirm_mic: { Args: { p_mic_unique_identifier: string }; Returns: Json }
      email_account_status: { Args: { p_email: string }; Returns: string }
      email_exists: { Args: { p_email: string }; Returns: boolean }
      get_mic_like_counts: {
        Args: { min_likes?: number; row_limit?: number }
        Returns: {
          dislikes: number
          likes: number
          mic_unique_identifier: string
        }[]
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
      is_current_user_admin: { Args: never; Returns: boolean }
      parse_last_verified: { Args: { t: string }; Returns: string }
      refresh_mic_rating_total: {
        Args: { p_mic_unique_identifier: string }
        Returns: undefined
      }
      report_mic: { Args: { p_mic_unique_identifier: string }; Returns: Json }
      resolve_motd_for: { Args: { target_date: string }; Returns: string }
      slugify_text: { Args: { t: string }; Returns: string }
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
