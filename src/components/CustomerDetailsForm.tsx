/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CustomerDetails } from '../types';
import { Calendar, Users, MapPin, MessageSquare, User, Phone, Mail, Clock } from 'lucide-react';

interface CustomerDetailsFormProps {
  details: CustomerDetails;
  onChange: (updated: CustomerDetails) => void;
  status?: 'draft' | 'invoice';
}

export default function CustomerDetailsForm({ details, onChange, status = 'draft' }: CustomerDetailsFormProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    onChange({
      ...details,
      [name]: name === 'guestCount' ? parseInt(value) || 0 : value,
    });
  };

  return (
    <div className="space-y-4" id="customer-details-section">
      <h3 className="text-sm font-bold tracking-wider text-slate-900 uppercase">
        Client & Event Information
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="client-form-grid">
        {/* Client Contact Info Box */}
        <div className="bg-white border border-slate-300 rounded-lg p-5 space-y-4 shadow-2xs">
          <span className="text-xs font-bold tracking-wider text-slate-900 uppercase block mb-1">
            Client Contact Details
          </span>

          {/* Client Name */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-4 h-4 text-slate-700" />
              Contact Name / Organization
            </label>
            <input
              type="text"
              name="name"
              value={details.name}
              onChange={handleChange}
              placeholder="e.g. Sarah Jenkins (Birthday Party)"
              className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-300 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 transition-all focus:border-orange-500"
              id="client-name-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Email */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-slate-700" />
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={details.email}
                onChange={handleChange}
                placeholder="sarah@example.com"
                className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-300 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm"
                id="client-email-input"
              />
            </div>

            {/* Phone */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-slate-700" />
                Phone Number
              </label>
              <input
                type="text"
                name="phone"
                value={details.phone}
                onChange={handleChange}
                placeholder="+1 (555) 234-5678"
                className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-300 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm"
                id="client-phone-input"
              />
            </div>
          </div>

          {/* Contact Address */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-slate-700" />
              Contact Address
            </label>
            <input
              type="text"
              name="address"
              value={details.address || ''}
              onChange={handleChange}
              placeholder="e.g. 742 Evergreen Terrace, Springfield"
              className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-300 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              id="client-address-input"
            />
          </div>

          {/* Quote / Invoice Date at bottom of Client Contact Details */}
          <div className="space-y-1 pt-2 border-t border-slate-300">
            <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-orange-600" />
              {status === 'invoice' ? 'Invoice Date' : 'Quote Date'}
            </label>
            <input
              type="date"
              name={status === 'invoice' ? 'invoiceDate' : 'quoteDate'}
              value={status === 'invoice' ? (details.invoiceDate || '') : (details.quoteDate || '')}
              onChange={handleChange}
              className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-300 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm"
              id={status === 'invoice' ? 'invoice-date-input' : 'quote-date-input'}
            />
          </div>
        </div>

        {/* Event Specification Box */}
        <div className="bg-white border border-slate-300 rounded-lg p-5 space-y-4 shadow-2xs">
          <span className="text-xs font-bold tracking-wider text-slate-900 uppercase block mb-1">
            BBQ Event Specifications
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Event Date */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-700" />
                Event Date
              </label>
              <input
                type="date"
                name="eventDate"
                value={details.eventDate}
                onChange={handleChange}
                className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm"
                id="event-date-input"
              />
            </div>

            {/* Event Time */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-700" />
                Start Time
              </label>
              <input
                type="text"
                name="eventTime"
                value={details.eventTime}
                onChange={handleChange}
                placeholder="e.g. 1:00 PM"
                className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm"
                id="event-time-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Guest Count */}
            <div className="sm:col-span-1 space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-700" />
                Guest Count
              </label>
              <input
                type="number"
                name="guestCount"
                min="0"
                value={details.guestCount === 0 ? '' : details.guestCount}
                onChange={handleChange}
                placeholder="0"
                className="w-full text-base px-3.5 py-2.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-mono font-bold text-slate-900"
                id="event-guests-input"
              />
            </div>

            {/* Location */}
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-700" />
                Venue Location
              </label>
              <input
                type="text"
                name="location"
                value={details.location}
                onChange={handleChange}
                placeholder="e.g. Golden Gate Park, Meadow 3"
                className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                id="event-location-input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Event Notes / Special Requests */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2 shadow-2xs">
        <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4 text-slate-700" />
          Event Details, Special Requests & Dietaries
        </label>
        <textarea
          name="notes"
          value={details.notes}
          onChange={handleChange}
          rows={3}
          placeholder="e.g. Include vegan burgers for 5 guests. Require trash bins and standard canopy. Food served buffet style."
          className="w-full text-base font-semibold text-slate-900 px-3.5 py-2.5 border border-slate-200 rounded-sm focus:outline-hidden focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
          id="event-notes-input"
        />
      </div>
    </div>
  );
}
