import React from 'react';
import { Plus } from 'lucide-react';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';
import Input from '@/shared/components/common/Input';

export const PetManagementModals = ({
  addPetOpen,
  setAddPetOpen,
  addingPet,
  petForm,
  setPetForm,
  petFormError,
  setPetFormError,
  onAddPetSubmit,
  petToRemove,
  setPetToRemove,
  removingPet,
  onConfirmRemovePet,
}) => (
  <>
    <Modal
      isOpen={addPetOpen}
      onClose={() => !addingPet && setAddPetOpen(false)}
      title="Thêm bé thú cưng mới"
      size="md"
    >
      <form onSubmit={onAddPetSubmit} noValidate className="space-y-4">
        <Input
          id="pet-status-add-name"
          data-testid="add-pet-name-input"
          label="Tên bé cưng"
          required
          value={petForm.name}
          onChange={(e) => {
            setPetForm((prev) => ({ ...prev, name: e.target.value }));
            if (petFormError) setPetFormError('');
          }}
          error={petFormError}
          errorTestId="error-add-pet-name"
          placeholder="VD: Mochi, Kem, Bông, Bắp..."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Loài <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="add-pet-type-dog"
                onClick={() => setPetForm((prev) => ({ ...prev, type: 'dog' }))}
                className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  petForm.type === 'dog'
                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                }`}
              >
                🐶 Chó
              </button>
              <button
                type="button"
                data-testid="add-pet-type-cat"
                onClick={() => setPetForm((prev) => ({ ...prev, type: 'cat' }))}
                className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  petForm.type === 'cat'
                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                }`}
              >
                🐱 Mèo
              </button>
            </div>
          </div>

          <Input
            id="pet-status-add-breed"
            data-testid="add-pet-breed-input"
            label="Giống loài"
            value={petForm.breed}
            onChange={(e) => setPetForm((prev) => ({ ...prev, breed: e.target.value }))}
            placeholder="VD: Corgi, Poodle, Mèo Anh..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
          <Input
            id="pet-status-add-age"
            data-testid="add-pet-age-input"
            label="Độ tuổi"
            value={petForm.age}
            onChange={(e) => setPetForm((prev) => ({ ...prev, age: e.target.value }))}
            placeholder="VD: 1 tuổi"
          />
          <Input
            id="pet-status-add-weight"
            data-testid="add-pet-weight-input"
            label="Cân nặng"
            value={petForm.weight}
            onChange={(e) => setPetForm((prev) => ({ ...prev, weight: e.target.value }))}
            placeholder="VD: 5 kg"
          />
          <div className="w-full">
            <label
              htmlFor="pet-status-add-gender"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Giới tính
            </label>
            <select
              id="pet-status-add-gender"
              data-testid="add-pet-gender-select"
              value={petForm.gender}
              onChange={(e) => setPetForm((prev) => ({ ...prev, gender: e.target.value }))}
              className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:border-orange-500"
            >
              <option value="Đực">Đực</option>
              <option value="Cái">Cái</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => setAddPetOpen(false)}
            disabled={addingPet}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            data-testid="submit-add-pet-btn"
            variant="primary"
            size="md"
            icon={Plus}
            loading={addingPet}
          >
            Thêm bé cưng
          </Button>
        </div>
      </form>
    </Modal>

    <Modal
      isOpen={Boolean(petToRemove)}
      onClose={() => !removingPet && setPetToRemove(null)}
      title="Gỡ bé khỏi danh sách theo dõi"
      maxWidth="max-w-md"
    >
      {petToRemove && (
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Bạn có chắc muốn gỡ bé <strong className="text-slate-900 dark:text-white">{petToRemove.name}</strong> ({petToRemove.breed || (petToRemove.type === 'cat' ? 'Mèo' : 'Chó')}) khỏi danh sách thú cưng đang theo dõi không? Sau khi gỡ, bạn sẽ có thêm chỗ trống để thêm bé mới.
          </p>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setPetToRemove(null)}
              disabled={removingPet}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              data-testid="confirm-remove-pet-btn"
              loading={removingPet}
              onClick={onConfirmRemovePet}
            >
              Gỡ bé này
            </Button>
          </div>
        </div>
      )}
    </Modal>
  </>
);

export default PetManagementModals;
